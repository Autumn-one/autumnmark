#import <AppKit/AppKit.h>
#include <errno.h>
#include <fcntl.h>
#include <signal.h>
#include <stdio.h>
#include <sys/file.h>
#include <sys/stat.h>
#include <unistd.h>

static BOOL matches(NSString *path, NSString *identity) {
  struct stat st;
  if (lstat(path.fileSystemRepresentation, &st) || !S_ISDIR(st.st_mode)) return NO;
  NSString *actual = [NSString stringWithFormat:@"%u:%llu", (unsigned)st.st_dev, (unsigned long long)st.st_ino];
  return [actual isEqualToString:identity];
}

static BOOL running(NSString *target) {
  for (NSRunningApplication *app in NSWorkspace.sharedWorkspace.runningApplications) {
    if ([app.bundleURL.path.stringByResolvingSymlinksInPath isEqualToString:target]) return YES;
  }
  return NO;
}

static void tick(void) {
  [NSRunLoop.currentRunLoop runUntilDate:[NSDate dateWithTimeIntervalSinceNow:0.1]];
}

static NSRunningApplication *launch(NSString *path, NSArray<NSString *> *args, BOOL *completed) {
  NSWorkspaceOpenConfiguration *config = [NSWorkspaceOpenConfiguration configuration];
  config.createsNewApplicationInstance = YES;
  config.arguments = args;
  __block BOOL finished = NO;
  __block NSRunningApplication *result = nil;
  [NSWorkspace.sharedWorkspace openApplicationAtURL:[NSURL fileURLWithPath:path]
      configuration:config completionHandler:^(NSRunningApplication *app, NSError *error) {
        dispatch_async(dispatch_get_main_queue(), ^{
          result = app;
          finished = YES;
          if (error) NSLog(@"AutumnMark launch failed: %@", error);
        });
      }];
  NSDate *deadline = [NSDate dateWithTimeIntervalSinceNow:20];
  while (!finished && deadline.timeIntervalSinceNow > 0) tick();
  *completed = finished;
  return result;
}

static int report(NSString *message, NSString *directory) {
  NSLog(@"AutumnMark update failed: %@", directory);
  if (message.length) {
    [NSApplication sharedApplication];
    [NSApp setActivationPolicy:NSApplicationActivationPolicyAccessory];
    [NSApp activateIgnoringOtherApps:YES];
    NSAlert *alert = [NSAlert new];
    alert.messageText = message;
    alert.informativeText = directory;
    [alert runModal];
  }
  return 1;
}

static int install(NSArray<NSString *> *args) {
  NSString *target = args[1], *version = args[3], *nonce = args[4];
  NSString *original = args[5], *incoming = args[6], *profile = args[7], *message = args[8];
  NSString *directory = NSFileManager.defaultManager.currentDirectoryPath;
  NSString *staged = [directory stringByAppendingPathComponent:@"AutumnMark.app"];
  NSString *receipt = [directory stringByAppendingPathComponent:@"confirmed"];
  NSString *expected = [NSString stringWithFormat:@"%@:%@", version, nonce];
  pid_t parent = args[2].intValue;
  if (parent <= 1 || ![target hasSuffix:@".app"] || !target.isAbsolutePath) return 2;
  NSString *sibling = [target.stringByDeletingLastPathComponent
      stringByAppendingPathComponent:[@".autumnmark-update-" stringByAppendingString:nonce]];
  if (![directory.stringByResolvingSymlinksInPath isEqualToString:sibling.stringByResolvingSymlinksInPath] ||
      ![directory.lastPathComponent isEqualToString:sibling.lastPathComponent]) return 4;
  if (chdir("/") != 0) return 5;

  NSDate *deadline = [NSDate dateWithTimeIntervalSinceNow:30];
  while (YES) {
    int alive = kill(parent, 0);
    if (alive != 0 && errno == ESRCH && !running(target)) break;
    if (deadline.timeIntervalSinceNow <= 0) return report(message, directory);
    tick();
  }

  // Hold the lock on the original inode across the swap, including any rollback.
  int lock = open(target.fileSystemRepresentation, O_RDONLY | O_DIRECTORY | O_NOFOLLOW);
  if (lock < 0 || flock(lock, LOCK_EX | LOCK_NB) != 0 ||
      !matches(target, original) || !matches(staged, incoming) || running(target)) {
    return report(message, directory);
  }
  NSMutableArray *argsForLaunch = [NSMutableArray array];
  if (profile.length) [argsForLaunch addObject:[@"--user-data-dir=" stringByAppendingString:profile]];
  BOOL completed = NO;
  int swapped = renamex_np(target.fileSystemRepresentation, staged.fileSystemRepresentation, RENAME_SWAP);
  if (swapped != 0) {
    if (matches(target, original) && !running(target)) launch(target, argsForLaunch, &completed);
    return report(message, directory);
  }

  NSRunningApplication *app = launch(target,
    [argsForLaunch arrayByAddingObject:[@"--update-confirm=" stringByAppendingString:nonce]], &completed);
  deadline = [NSDate dateWithTimeIntervalSinceNow:20];
  while (app && !app.terminated && deadline.timeIntervalSinceNow > 0) {
    NSString *value = [NSString stringWithContentsOfFile:receipt encoding:NSUTF8StringEncoding error:nil];
    if ([value isEqualToString:expected] && matches(target, incoming) && matches(staged, original)) {
      NSError *error = nil;
      [NSFileManager.defaultManager removeItemAtPath:directory error:&error];
      if (error) NSLog(@"AutumnMark update cleanup failed: %@", error);
      return 0;
    }
    tick();
  }

  // A slow or uncertain launch is not permission to move a running application.
  if (!completed || (app && !app.terminated) || running(target)) {
    NSLog(@"AutumnMark startup unconfirmed, retaining backup at %@", staged);
    return 3;
  }
  if (matches(target, incoming) && matches(staged, original)) {
    int restored = renamex_np(target.fileSystemRepresentation, staged.fileSystemRepresentation, RENAME_SWAP);
    if (restored == 0) {
      NSLog(@"AutumnMark rollback completed");
      launch(target, argsForLaunch, &completed);
    }
  }
  return report(message, directory);
}

int main(int argc, const char *argv[]) {
  @autoreleasepool {
    if (argc != 9) return 6;
    NSMutableArray *args = [NSMutableArray arrayWithCapacity:argc];
    for (int i = 0; i < argc; ++i) {
      NSString *arg = [NSString stringWithUTF8String:argv[i]];
      if (!arg) return 6;
      [args addObject:arg];
    }
    return install(args);
  }
}
