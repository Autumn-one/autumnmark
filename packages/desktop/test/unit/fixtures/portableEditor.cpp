#include <windows.h>
#include <filesystem>
#include <fstream>

int WINAPI wWinMain(HINSTANCE, HINSTANCE, PWSTR, int) {
  namespace fs = std::filesystem;
  if (__argc != 5 || std::wstring(__wargv[1]) != L"--user-data-dir" ||
      std::wstring(__wargv[3]) != L"--update-confirm") return 1;
  const auto folder = fs::path(__wargv[2]);
  if (fs::exists(folder / "crash")) return 2;
  const auto work = L".autumnmark-update-" + std::wstring(__wargv[4]);
  std::ofstream(folder / "started") << GetCurrentProcessId();
  for (int i = 0; i < 200; ++i) {
    if (fs::exists(fs::path(work) / "confirmed")) return 0;
    Sleep(50);
  }
  return 3;
}
