// LessonLeaf for macOS. The signed-in dashboard is served by the same origin
// on every device. No injected login script, credentials, or database key.
#ifdef CROSS_INTERFACES
#import "MacInterfaces.h"
#else
#import <Cocoa/Cocoa.h>
#import <WebKit/WebKit.h>
#endif

static NSString *const LibraryURL = @"https://lessonleaf-study-4r8k.workspace-739348.chatgpt.site/";

@interface LeafController : NSObject <NSApplicationDelegate, WKNavigationDelegate, WKUIDelegate>
@property(nonatomic,strong) NSWindow *window;
@property(nonatomic,strong) WKWebView *browser;
@property(nonatomic,strong) NSWindow *popup;
@property(nonatomic,assign) BOOL presentingError;
@end

static NSMenu *submenu(NSMenu *bar, NSString *name) {
    NSMenuItem *top = [[NSMenuItem alloc] initWithTitle:name action:NULL keyEquivalent:@""];
    NSMenu *menu = [[NSMenu alloc] initWithTitle:name];
    [bar addItem:top];
    [top setSubmenu:menu];
    return menu;
}

static void item(NSMenu *menu, NSString *name, SEL action, NSString *key, id target) {
    NSMenuItem *entry = [[NSMenuItem alloc] initWithTitle:name action:action keyEquivalent:key];
    [entry setTarget:target];
    [menu addItem:entry];
}

static void separator(NSMenu *menu) {
    [menu addItem:[NSMenuItem separatorItem]];
}

@implementation LeafController
- (void)installMenus {
    NSApplication *app = [NSApplication sharedApplication];
    NSMenu *bar = [NSMenu new];
    NSMenu *main = submenu(bar, @"LessonLeaf");
    item(main, @"About LessonLeaf", @selector(orderFrontStandardAboutPanel:), @"", app);
    separator(main);
    item(main, @"Hide LessonLeaf", @selector(hide:), @"h", app);
    item(main, @"Show All", @selector(unhideAllApplications:), @"", app);
    separator(main);
    item(main, @"Quit LessonLeaf", @selector(terminate:), @"q", app);

    NSMenu *library = submenu(bar, @"Library");
    item(library, @"My Library", @selector(home:), @"l", self);
    item(library, @"Open on Phone…", @selector(phone:), @"p", self);
    item(library, @"Copy Library Link", @selector(copyLink:), @"", self);
    item(library, @"Open Library in Browser", @selector(openBrowser:), @"b", self);
    separator(library);
    item(library, @"Preview Sample Library", @selector(sample:), @"", self);
    separator(library);
    item(library, @"Close Window", @selector(performClose:), @"w", nil);

    NSMenu *edit = submenu(bar, @"Edit");
    item(edit, @"Undo", @selector(undo:), @"z", nil);
    item(edit, @"Redo", @selector(redo:), @"Z", nil);
    separator(edit);
    item(edit, @"Cut", @selector(cut:), @"x", nil);
    item(edit, @"Copy", @selector(copy:), @"c", nil);
    item(edit, @"Paste", @selector(paste:), @"v", nil);
    item(edit, @"Select All", @selector(selectAll:), @"a", nil);

    NSMenu *view = submenu(bar, @"View");
    item(view, @"Reload", @selector(refresh:), @"r", self);
    item(view, @"Back", @selector(back:), @"[", self);
    item(view, @"Forward", @selector(forward:), @"]", self);
    separator(view);
    item(view, @"Zoom In", @selector(bigger:), @"+", self);
    item(view, @"Zoom Out", @selector(smaller:), @"-", self);
    item(view, @"Actual Size", @selector(standard:), @"0", self);
    separator(view);
    item(view, @"Enter Full Screen", @selector(toggleFullScreen:), @"", nil);

    NSMenu *window = submenu(bar, @"Window");
    item(window, @"Minimize", @selector(performMiniaturize:), @"m", nil);
    item(window, @"Zoom", @selector(performZoom:), @"", nil);
    separator(window);
    item(window, @"Bring All to Front", @selector(arrangeInFront:), @"", app);
    [app setWindowsMenu:window];

    NSMenu *help = submenu(bar, @"Help");
    item(help, @"Sign-in and Sync Help", @selector(help:), @"?", self);
    [app setMainMenu:bar];
}

- (NSWindow *)makeWindowWithWidth:(double)width height:(double)height {
    NSRect area = [[NSScreen mainScreen] visibleFrame];
    if (area.size.width > 0 && width > area.size.width - 30) width = area.size.width - 30;
    if (area.size.height > 0 && height > area.size.height - 60) height = area.size.height - 60;
    NSWindow *w = [[NSWindow alloc] initWithContentRect:NSMakeRect(0,0,width,height)
        styleMask:NSWindowStyleMaskTitled | NSWindowStyleMaskClosable |
            NSWindowStyleMaskMiniaturizable | NSWindowStyleMaskResizable
        backing:NSBackingStoreBuffered defer:NO];
    [w setReleasedWhenClosed:NO];
    [w setContentMinSize:NSMakeSize(460,430)];
    [w setTitle:@"LessonLeaf"];
    [w center];
    return w;
}

- (WKWebView *)installViewInWindow:(NSWindow *)w configuration:(WKWebViewConfiguration *)config {
    WKWebView *web = [[WKWebView alloc] initWithFrame:[[w contentView] bounds] configuration:config];
    [web setNavigationDelegate:self];
    [web setUIDelegate:self];
    [web setAllowsBackForwardNavigationGestures:YES];
    [web setAutoresizingMask:NSViewWidthSizable | NSViewHeightSizable];
    [w setContentView:web];
    [w makeFirstResponder:web];
    return web;
}

- (void)applicationDidFinishLaunching:(NSNotification *)notification {
    [self installMenus];
    self.window = [self makeWindowWithWidth:1340 height:950];
    [self.window setFrameAutosaveName:@"LessonLeafDashboard"];
    WKWebViewConfiguration *config = [WKWebViewConfiguration new];
    [config setWebsiteDataStore:[WKWebsiteDataStore defaultDataStore]];
    if ([[config preferences] respondsToSelector:@selector(setElementFullscreenEnabled:)]) {
        [[config preferences] setElementFullscreenEnabled:YES];
    }
    self.browser = [self installViewInWindow:self.window configuration:config];
    [self.window makeKeyAndOrderFront:nil];
    [[NSApplication sharedApplication] activateIgnoringOtherApps:YES];
    [self home:nil];
}

- (BOOL)applicationShouldTerminateAfterLastWindowClosed:(NSApplication *)sender { return YES; }
- (BOOL)applicationShouldHandleReopen:(NSApplication *)sender hasVisibleWindows:(BOOL)visible {
    [self.window makeKeyAndOrderFront:nil];
    return YES;
}

- (void)loadPage:(NSString *)address {
    [self.window makeKeyAndOrderFront:nil];
    [self.browser loadRequest:[NSURLRequest requestWithURL:[NSURL URLWithString:address]]];
}

- (void)home:(id)sender { [self loadPage:LibraryURL]; }
- (void)sample:(id)sender { [self loadPage:[LibraryURL stringByAppendingString:@"?demo=1"]]; }
- (void)refresh:(id)sender { if ([self.browser URL]) [self.browser reload]; else [self home:nil]; }
- (void)back:(id)sender { if ([self.browser canGoBack]) [self.browser goBack]; }
- (void)forward:(id)sender { if ([self.browser canGoForward]) [self.browser goForward]; }
- (void)bigger:(id)sender { if ([self.browser pageZoom] < 1.99) [self.browser setPageZoom:[self.browser pageZoom]+0.1]; }
- (void)smaller:(id)sender { if ([self.browser pageZoom] > 0.71) [self.browser setPageZoom:[self.browser pageZoom]-0.1]; }
- (void)standard:(id)sender { [self.browser setPageZoom:1.0]; }
- (void)openBrowser:(id)sender {
    [[NSWorkspace sharedWorkspace] openURL:[NSURL URLWithString:LibraryURL]];
}
- (void)copyLink:(id)sender {
    NSPasteboard *p = [NSPasteboard generalPasteboard];
    [p clearContents];
    [p setString:LibraryURL forType:@"public.utf8-plain-text"];
}
- (void)phone:(id)sender {
    NSAlert *a = [NSAlert new];
    [a setMessageText:@"Open LessonLeaf on your phone"];
    [a setInformativeText:@"Scan this code with your camera and sign in with the same ChatGPT account. The code contains only your library link.\n\nSave and close your recording on one device before resuming it on the other."];
    NSImageView *qr = [[NSImageView alloc] initWithFrame:NSMakeRect(0,0,245,245)];
    [qr setImageScaling:NSImageScaleProportionallyUpOrDown];
    [qr setImage:[NSImage imageNamed:@"Phone"]];
    [a setAccessoryView:qr];
    [a addButtonWithTitle:@"Done"];
    [a addButtonWithTitle:@"Copy Link"];
    if ([a runModal] == NSAlertSecondButtonReturn) [self copyLink:nil];
}
- (void)help:(id)sender {
    NSAlert *a = [NSAlert new];
    [a setMessageText:@"Your private library"];
    [a setInformativeText:@"Use Continue with ChatGPT and choose the same account on each device. The old local LessonLeaf username is separate.\n\nSave a YouTube link under a subject, unit and lesson. After watching, use Save & close. If you watched in YouTube, set the resume time manually.\n\nFor another device choose Library → Open on Phone. Sample library edits are temporary.\n\nIf your sign-in provider requires a regular browser, choose Open in Browser and use your library there."];
    [a addButtonWithTitle:@"Done"];
    [a addButtonWithTitle:@"Open in Browser"];
    if ([a runModal] == NSAlertSecondButtonReturn) [self openBrowser:nil];
}

- (void)webView:(WKWebView *)web didStartProvisionalNavigation:(WKNavigation *)navigation {
    if (web==self.browser) [self.window setTitle:@"LessonLeaf — Connecting…"];
}
- (void)webView:(WKWebView *)web didCommitNavigation:(WKNavigation *)navigation {
    NSString *host = [[web URL] host];
    if (host) [[web window] setTitle:[@"LessonLeaf — " stringByAppendingString:host]];
}
- (void)webView:(WKWebView *)web didFinishNavigation:(WKNavigation *)navigation {
    if ([[[web URL] host] isEqualToString:[[NSURL URLWithString:LibraryURL] host]]) {
        [[web window] setTitle:[[[web URL] query] isEqualToString:@"demo=1"]?
             @"LessonLeaf — Sample library":@"LessonLeaf"];
    }
}

// Only HTTPS loads are allowed at the top level. Video frames use WebKit's
// usual cross-origin restrictions. Open YouTube links in the system browser.
- (void)webView:(WKWebView *)web decidePolicyForNavigationAction:(WKNavigationAction *)action
      decisionHandler:(void (^)(WKNavigationActionPolicy))decide {
    NSURL *url = [[action request] URL];
    if ([action targetFrame] && ![[action targetFrame] isMainFrame]) {
        decide(WKNavigationActionPolicyAllow);
        return;
    }
    NSString *host = [url host];
    if ([[url absoluteString] isEqualToString:@"about:blank"]) {
        decide(WKNavigationActionPolicyAllow);
    } else if (![[url scheme] isEqualToString:@"https"]) {
        decide(WKNavigationActionPolicyCancel);
    } else if ([host isEqualToString:@"youtu.be"] || [host isEqualToString:@"youtube.com"] ||
               [host hasSuffix:@".youtube.com"]) {
        decide(WKNavigationActionPolicyCancel);
        [[NSWorkspace sharedWorkspace] openURL:url];
    } else {
        decide(WKNavigationActionPolicyAllow);
    }
}
- (WKWebView *)webView:(WKWebView *)web createWebViewWithConfiguration:(WKWebViewConfiguration *)config
      forNavigationAction:(WKNavigationAction *)action windowFeatures:(WKWindowFeatures *)features {
    if ([action targetFrame]) return nil;
    NSURL *url = [[action request] URL];
    if ([[url scheme] isEqualToString:@"https"] && [action navigationType]==WKNavigationTypeLinkActivated) {
        [[NSWorkspace sharedWorkspace] openURL:url];
        return nil;
    }
    [self.popup close];
    self.popup = [self makeWindowWithWidth:680 height:800];
    WKWebView *extra = [self installViewInWindow:self.popup configuration:config];
    [self.popup makeKeyAndOrderFront:nil];
    return extra;
}
- (void)webViewDidClose:(WKWebView *)web {
    if (web!=self.browser && [web window]==self.popup) [self.popup close];
}
- (void)failure:(NSError *)error {
    if ([error code]==-999 || self.presentingError) return;
    self.presentingError=YES;
    [self.window setTitle:@"LessonLeaf — Unable to connect"];
    NSAlert *a=[NSAlert new];
    [a setMessageText:@"Couldn’t load LessonLeaf"];
    [a setInformativeText:[error localizedDescription] ?: @"Please check your internet connection, then try again."];
    [a addButtonWithTitle:@"Try Again"];
    [a addButtonWithTitle:@"Open in Browser"];
    [a addButtonWithTitle:@"Cancel"];
    NSInteger response=[a runModal];
    self.presentingError=NO;
    if (response==NSAlertFirstButtonReturn) [self home:nil];
    if (response==NSAlertSecondButtonReturn) [self openBrowser:nil];
}
- (void)webView:(WKWebView *)web didFailNavigation:(WKNavigation *)n withError:(NSError *)error {
    [self failure:error];
}
- (void)webView:(WKWebView *)web didFailProvisionalNavigation:(WKNavigation *)n withError:(NSError *)error {
    [self failure:error];
}
- (void)webViewWebContentProcessDidTerminate:(WKWebView *)web {
    if (web==self.browser) [self failure:nil];
}
@end

int main(void) {
    @autoreleasepool {
        NSApplication *app=[NSApplication sharedApplication];
        [app setActivationPolicy:NSApplicationActivationPolicyRegular];
        static LeafController *controller;
        controller=[LeafController new];
        [app setDelegate:controller];
        [app run];
    }
    return 0;
}
