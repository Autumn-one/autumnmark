#define NOMINMAX
#define _WIN32_WINNT 0x0A00
#include <windows.h>
#include <bcrypt.h>
#include <tlhelp32.h>
#include <algorithm>
#include <array>
#include <filesystem>
#include <fstream>
#include <map>
#include <memory>
#include <stdexcept>
#include <string>
#include <vector>

namespace fs = std::filesystem;
using std::wstring;
using Handle = std::unique_ptr<void, decltype(&CloseHandle)>;

static void require(bool ok) {
  if (!ok) throw std::runtime_error("Portable update failed");
}

static Handle checked(HANDLE h) {
  require(h != nullptr && h != INVALID_HANDLE_VALUE);
  return Handle(h, CloseHandle);
}

static DWORD attributes(const fs::path& path) {
  const DWORD flags = GetFileAttributesW(path.c_str());
  if (flags == INVALID_FILE_ATTRIBUTES) {
    const DWORD error = GetLastError();
    require(error == ERROR_FILE_NOT_FOUND || error == ERROR_PATH_NOT_FOUND);
  } else {
    require(!(flags & FILE_ATTRIBUTE_REPARSE_POINT));
  }
  return flags;
}

static void expectEntry(const fs::path& path, bool directory) {
  const auto flags = attributes(path);
  require(flags != INVALID_FILE_ATTRIBUTES && bool(flags & FILE_ATTRIBUTE_DIRECTORY) == directory);
}

static bool same(const wstring& a, const wstring& b) {
  return CompareStringOrdinal(a.c_str(), -1, b.c_str(), -1, TRUE) == CSTR_EQUAL;
}

static std::string utf8(const wstring& text) {
  const int length = static_cast<int>(text.size());
  const int bytes = WideCharToMultiByte(CP_UTF8, WC_ERR_INVALID_CHARS, text.data(), length, nullptr, 0, nullptr, nullptr);
  require(bytes > 0);
  std::string result(bytes, '\0');
  const int written = WideCharToMultiByte(CP_UTF8, WC_ERR_INVALID_CHARS, text.data(), length, result.data(), bytes, nullptr, nullptr);
  require(written == bytes);
  return result;
}

class Sha256 {
  BCRYPT_HASH_HANDLE hash = nullptr;
public:
  Sha256() {
    auto status = BCryptCreateHash(BCRYPT_SHA256_ALG_HANDLE, &hash, nullptr, 0, nullptr, 0, 0);
    require(BCRYPT_SUCCESS(status));
  }
  ~Sha256() { BCryptDestroyHash(hash); }
  Sha256(const Sha256&) = delete;
  Sha256& operator=(const Sha256&) = delete;
  void add(char* data, size_t size) {
    auto status = BCryptHashData(hash, reinterpret_cast<PUCHAR>(data), static_cast<ULONG>(size), 0);
    require(BCRYPT_SUCCESS(status));
  }
  std::string finish() {
    UCHAR digest[32];
    auto status = BCryptFinishHash(hash, digest, sizeof(digest), 0);
    require(BCRYPT_SUCCESS(status));
    constexpr char hex[] = "0123456789abcdef";
    std::string result;
    for (auto byte : digest) {
      result += hex[byte >> 4];
      result += hex[byte & 15];
    }
    return result;
  }
};

static std::string fileHash(const fs::path& path) {
  expectEntry(path, false);
  std::ifstream input(path, std::ios::binary);
  Sha256 hash;
  std::array<char, 65536> block;
  while (input) {
    input.read(block.data(), block.size());
    hash.add(block.data(), static_cast<size_t>(input.gcount()));
  }
  require(input.eof() && !input.bad());
  return hash.finish();
}

// Matches the UTF-16 path ordering and UTF-8 records in windowsArchive.ts.
// Include directories so an added empty directory cannot displace a user's folder.
static std::string treeHash(const fs::path& staged) {
  expectEntry(staged, true);
  std::map<wstring, std::string> entries;
  for (const auto& entry : fs::recursive_directory_iterator(staged)) {
    const auto name = entry.path().lexically_relative(staged).generic_wstring();
    const auto flags = attributes(entry.path());
    require(flags != INVALID_FILE_ATTRIBUTES);
    entries[name] = flags & FILE_ATTRIBUTE_DIRECTORY ? "-" : fileHash(entry.path());
  }
  Sha256 hash;
  for (const auto& [name, value] : entries) {
    auto line = value + " " + utf8(name) + "\n";
    hash.add(line.data(), line.size());
  }
  return hash.finish();
}

static bool matches(const fs::path& file, const std::string& text) {
  const auto flags = attributes(file);
  if (flags == INVALID_FILE_ATTRIBUTES || (flags & FILE_ATTRIBUTE_DIRECTORY)) return false;
  std::ifstream stream(file, std::ios::binary);
  std::string data(text.size() + 1, '\0');
  stream.read(data.data(), data.size());
  return stream.gcount() == static_cast<std::streamsize>(text.size()) && data.compare(0, text.size(), text) == 0;
}

static void setPhase(const fs::path& work, const std::string& phase) {
  const auto temp = work / "phase.tmp";
  auto file = checked(CreateFileW(temp.c_str(), GENERIC_WRITE, 0, nullptr, CREATE_NEW, FILE_ATTRIBUTE_NORMAL, nullptr));
  DWORD count = 0;
  const BOOL written = WriteFile(file.get(), phase.data(), static_cast<DWORD>(phase.size()), &count, nullptr);
  require(written && count == phase.size());
  file.reset();
  const BOOL renamed = MoveFileExW(temp.c_str(), (work / "phase").c_str(), MOVEFILE_REPLACE_EXISTING | MOVEFILE_WRITE_THROUGH);
  require(renamed != FALSE);
}

// Electron child processes can still map the old program after the parent exits.
static bool running(const fs::path& exe) {
  auto snapshot = checked(CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0));
  PROCESSENTRY32W entry{};
  entry.dwSize = sizeof(entry);
  BOOL more = Process32FirstW(snapshot.get(), &entry);
  require(more != FALSE);
  do {
    if (same(entry.szExeFile, exe.filename())) {
      Handle process(OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, FALSE, entry.th32ProcessID), CloseHandle);
      if (process) {
        wstring image(32768, L'\0');
        DWORD size = static_cast<DWORD>(image.size());
        const BOOL ok = QueryFullProcessImageNameW(process.get(), 0, image.data(), &size);
        if (ok && same(image.substr(0, size), exe)) return true;
      }
    }
    more = Process32NextW(snapshot.get(), &entry);
  } while (more);
  require(GetLastError() == ERROR_NO_MORE_FILES);
  return false;
}

static void waitForExit(const fs::path& exe) {
  const auto start = GetTickCount64();
  for (;;) {
    const bool busy = running(exe);
    if (!busy) return;
    require(GetTickCount64() - start < 10000);
    Sleep(100);
  }
}

// A quoted Windows argument doubles backslashes before a quote or the closing delimiter.
static wstring quote(const wstring& arg) {
  wstring result = L"\"";
  size_t slashes = 0;
  for (wchar_t ch : arg) {
    if (ch == L'\\') {
      ++slashes;
      continue;
    }
    result.append(ch == L'"' ? 2 * slashes + 1 : slashes, L'\\');
    result += ch;
    slashes = 0;
  }
  return result.append(2 * slashes, L'\\') + L'"';
}

static Handle launch(const fs::path& exe, const wstring& profile, const wstring& nonce) {
  expectEntry(exe, false);
  auto command = quote(exe) + L" --user-data-dir " + quote(profile);
  if (!nonce.empty()) command += L" --update-confirm " + quote(nonce);
  STARTUPINFOW info{};
  info.cb = sizeof(info);
  PROCESS_INFORMATION child{};
  const BOOL started = CreateProcessW(exe.c_str(), command.data(), nullptr, nullptr, FALSE, 0, nullptr,
                                      exe.parent_path().c_str(), &info, &child);
  require(started != FALSE);
  CloseHandle(child.hThread);
  return checked(child.hProcess);
}

static void moveEntry(const fs::path& from, const fs::path& to) {
  attributes(from);
  for (int i = 0; i < 8; ++i) {
    const BOOL moved = MoveFileExW(from.c_str(), to.c_str(), MOVEFILE_WRITE_THROUGH);
    if (moved) return;
    Sleep(150);
  }
  throw std::runtime_error("Could not move update file");
}

// Old resource trees can contain junctions. Delete the link itself without visiting its target.
static void removeTree(const fs::path& path) {
  const DWORD flags = GetFileAttributesW(path.c_str());
  require(flags != INVALID_FILE_ATTRIBUTES);
  const bool directory = (flags & FILE_ATTRIBUTE_DIRECTORY) != 0;
  if (!(flags & FILE_ATTRIBUTE_REPARSE_POINT)) {
    if (directory) {
      for (const auto& entry : fs::directory_iterator(path)) removeTree(entry.path());
    } else if (flags & FILE_ATTRIBUTE_READONLY) {
      const BOOL changed = SetFileAttributesW(path.c_str(), flags & ~FILE_ATTRIBUTE_READONLY);
      require(changed != FALSE);
    }
  }
  // Even after the final process exits Windows may keep renamed images mapped for a while.
  const auto start = GetTickCount64();
  for (;;) {
    const BOOL deleted = directory ? RemoveDirectoryW(path.c_str()) : DeleteFileW(path.c_str());
    if (deleted) return;
    const auto error = GetLastError();
    require((error == ERROR_SHARING_VIOLATION || error == ERROR_ACCESS_DENIED) && GetTickCount64() - start < 8000);
    Sleep(200);
  }
}

enum class Startup { confirmed, exited, running };

static Startup awaitStartup(HANDLE child, const fs::path& work, const std::string& expected) {
  const auto start = GetTickCount64();
  for (;;) {
    const auto status = WaitForSingleObject(child, 100);
    const bool confirmed = matches(work / "confirmed", expected);
    if (confirmed) return Startup::confirmed;
    if (status == WAIT_OBJECT_0) return Startup::exited;
    if (status != WAIT_TIMEOUT || GetTickCount64() - start > 60000) return Startup::running;
  }
}

struct Update {
  fs::path work, root, exe;
  wstring profile, version, nonce;
  fs::path staged = work / "staged";
  fs::path backup = work / "backup";
  std::vector<fs::path> previous, installed;

  void replace() {
    std::vector<fs::path> names;
    for (const auto& entry : fs::directory_iterator(staged)) {
      const auto name = entry.path().filename();
      if (!same(name, exe.filename())) names.push_back(name);
    }
    names.push_back(exe.filename());
    previous.reserve(names.size());
    installed.reserve(names.size());
    const bool created = fs::create_directory(backup);
    require(created);
    // Keep the launcher absent until its matching runtime is in place.
    for (auto it = names.rbegin(); it != names.rend(); ++it) {
      const auto flags = attributes(root / *it);
      if (flags == INVALID_FILE_ATTRIBUTES) continue;
      moveEntry(root / *it, backup / *it);
      previous.push_back(*it);
    }
    for (const auto& name : names) {
      moveEntry(staged / name, root / name);
      installed.push_back(name);
    }
  }

  void rollback() {
    // A full disk can prevent status writes even when renames still work.
    try { setPhase(work, "rolling_back"); } catch (...) {}
    waitForExit(exe);
    for (auto it = installed.rbegin(); it != installed.rend(); ++it) moveEntry(root / *it, staged / *it);
    for (auto it = previous.rbegin(); it != previous.rend(); ++it) moveEntry(backup / *it, root / *it);
    setPhase(work, "rolled_back");
    launch(exe, profile, L"");
  }

  int run(const std::string& original, const std::string& prepared) {
    expectEntry(root / "resources", true);
    const auto marker = attributes(root / "resources" / "nsis-installed");
    require(marker == INVALID_FILE_ATTRIBUTES);
    expectEntry(exe, false);
    const auto current = fileHash(root / "resources" / "app.asar");
    require(current == original);
    const auto digest = treeHash(staged);
    require(digest == prepared);
    expectEntry(staged / exe.filename(), false);
    expectEntry(staged / "resources" / "app.asar", false);
    waitForExit(exe);
    Handle child(nullptr, CloseHandle);
    setPhase(work, "applying");
    try {
      replace();
      setPhase(work, "launching");
      child = launch(exe, profile, nonce);
    } catch (...) {
      rollback();
      return 1;
    }

    // Once a new process is live, an I/O error or timeout cannot safely trigger rollback.
    const auto receipt = utf8(version + L":" + nonce) + ":" + std::to_string(GetProcessId(child.get()));
    const auto startup = awaitStartup(child.get(), work, receipt);
    if (startup == Startup::exited) {
      child.reset();
      rollback();
      return 1;
    }
    if (startup == Startup::running) {
      setPhase(work, "unconfirmed");
      return 2;
    }
    expectEntry(backup, true);
    for (const auto& name : previous) removeTree(backup / name);
    const BOOL empty = RemoveDirectoryW(backup.c_str());
    require(empty != FALSE);
    const BOOL removed = RemoveDirectoryW(staged.c_str());
    require(removed != FALSE);
    setPhase(work, "completed");
    return 0;
  }
};

static int apply(wchar_t** args) {
  const wstring nonce(args[1]), version(args[2]), name(args[3]), profile(args[4]);
  require(nonce.size() == 32 && nonce.find_first_not_of(L"0123456789abcdef") == wstring::npos);
  require(!version.empty() && version.find_first_not_of(L"0123456789.") == wstring::npos);
  require(fs::path(name).filename() == name && same(fs::path(name).extension(), L".exe"));
  require(name.find_first_of(L"<>:\"|?*") == wstring::npos && fs::path(profile).is_absolute());

  wstring module(32768, L'\0');
  const auto length = GetModuleFileNameW(nullptr, module.data(), static_cast<DWORD>(module.size()));
  require(length > 0 && length < module.size());
  const auto work = fs::path(module.substr(0, length)).parent_path();
  const auto root = work.parent_path();
  require(work.filename() == L".autumnmark-update-" + nonce);
  expectEntry(work, true);
  expectEntry(root, true);
  const BOOL changed = SetCurrentDirectoryW(root.c_str());
  require(changed != FALSE);
  const auto lockFile = root / ".autumnmark-update.lock";
  const auto flags = attributes(lockFile);
  if (flags != INVALID_FILE_ATTRIBUTES) {
    const auto size = fs::file_size(lockFile);
    require(size == 0);
  }
  auto lock = checked(CreateFileW(lockFile.c_str(), GENERIC_WRITE | DELETE, 0, nullptr, OPEN_ALWAYS,
                                 FILE_FLAG_OPEN_REPARSE_POINT | FILE_FLAG_DELETE_ON_CLOSE, nullptr));
  const bool ready = matches(work / "phase", "ready");
  require(ready);
  Handle parent(OpenProcess(SYNCHRONIZE, FALSE, std::stoul(args[7])), CloseHandle);
  if (parent) {
    const DWORD result = WaitForSingleObject(parent.get(), 30000);
    require(result == WAIT_OBJECT_0);
    parent.reset();
  }
  Update update{work, root, root / name, profile, version, nonce};
  return update.run(utf8(args[5]), utf8(args[6]));
}

int WINAPI wWinMain(HINSTANCE, HINSTANCE, PWSTR, int) {
  if (__argc == 2 && wstring(__wargv[1]) == L"--check") return 0;
  if (__argc != 8) return 3;
  try {
    return apply(__wargv);
  } catch (...) {
    return 1;
  }
}
