// Native iPhone tabs. The access-controlled site supplies the origin and
// session for syncing. No token, account ID or raw library contents cross
// the app's navigation message channel.
#ifdef LEAF_CROSS_BUILD
#import "LeafInterfaces.h"
#else
#import <UIKit/UIKit.h>
#import <SafariServices/SafariServices.h>
#import <WebKit/WebKit.h>
#if defined(LL_SCREEN_TIME)
#import "LessonLeaf-Swift.h"
#define LL_FOCUS_ENABLED 1
#endif
#endif

static NSString *const LLHost=@"lessonleaf-study-4r8k.workspace-739348.chatgpt.site";
static NSString *const LLHome=@"https://lessonleaf-study-4r8k.workspace-739348.chatgpt.site/phone/app";
static NSString *const LLBrowser=@"https://lessonleaf-study-4r8k.workspace-739348.chatgpt.site/phone";
static NSString *const LLInterrupted=@"LLInterrupted05";
static NSString *const LLChannel=@"leafTabs";

@interface LLStudySceneDelegate : UIResponder <UIWindowSceneDelegate,WKNavigationDelegate,WKScriptMessageHandler,UITabBarDelegate>
@property (strong, nonatomic) UIWindow *window;
@end
@interface LLApplicationDelegate : UIResponder <UIApplicationDelegate>
@end
@implementation LLApplicationDelegate
- (UISceneConfiguration *)application:(UIApplication *)app configurationForConnectingSceneSession:(UISceneSession *)session options:(UISceneConnectionOptions *)options {
    UISceneConfiguration *config=[[UISceneConfiguration alloc] initWithName:@"Library" sessionRole:session.role];
    config.delegateClass=[LLStudySceneDelegate class];
    return config;
}
@end

// This app uses one scene. Keep the window and its native controls together.
static UIWindow *LLWindow;
static WKWebView *reader;
static WKUserContentController *channel;
static UITabBar *tabs;
static NSLayoutConstraint *barHeight;
static UIRefreshControl *refresh;
static UIView *recovery;
static UIStackView *launchView;
static NSArray *mainItems, *loginItems, *offlineItems;
static BOOL recovering,ready;
static NSInteger selected;
static BOOL LLSite(NSURL *url) {
    return [url.scheme isEqualToString:@"https"] && [url.host isEqualToString:LLHost];
}
static BOOL LLLocal(NSURL *url) {
    return url.isFileURL && [url.path isEqualToString:[NSBundle.mainBundle URLForResource:@"Offline" withExtension:@"html"].path];
}
static BOOL LLShell(NSURL *url) {
    return (LLSite(url)&&[url.path isEqualToString:@"/phone/app"])||LLLocal(url);
}
static UITabBarItem *LLItem(NSString *title, NSString *symbol, NSInteger tag) {
    return [[UITabBarItem alloc] initWithTitle:title image:[UIImage systemImageNamed:symbol] tag:tag];
}
static UIColor *LLGreen(BOOL dark) {
    return dark?[UIColor colorWithRed:0.51 green:0.89 blue:0.70 alpha:1]:
                [UIColor colorWithRed:0.055 green:0.40 blue:0.31 alpha:1];
}
static void LLInterruptedState(BOOL state) {
    [[NSUserDefaults standardUserDefaults] setBool:state forKey:LLInterrupted];
}
static void LLShowBar(BOOL visible) {
    tabs.hidden=!visible;
    barHeight.constant=visible?55:0;
}
static void LLResetContents(void) {
    [refresh endRefreshing];
    [channel removeScriptMessageHandlerForName:LLChannel];
#ifdef LL_FOCUS_ENABLED
    [channel removeScriptMessageHandlerForName:@"leafFocus"];
    [LLScreenTime reset];
#endif
    reader.navigationDelegate=nil;
    [reader stopLoading];
    [reader removeFromSuperview];
    [tabs removeFromSuperview];
    [recovery removeFromSuperview];
    [launchView removeFromSuperview];launchView=nil;
    channel=nil;reader=nil;tabs=nil;recovery=nil;refresh=nil;barHeight=nil;
    ready=NO;
}
static void LLExternal(NSURL *url){
    if([url.scheme isEqualToString:@"https"])
        [UIApplication.sharedApplication openURL:url options:[NSDictionary dictionary] completionHandler:nil];
}
@implementation LLStudySceneDelegate
- (UIWindow *)window {return LLWindow;}
- (void)setWindow:(UIWindow *)window {LLWindow=window;}

- (void)scene:(UIScene *)scene willConnectToSession:(UISceneSession *)session options:(UISceneConnectionOptions *)options {
    if (![scene isKindOfClass:[UIWindowScene class]])return;
    UIWindow *window=[[UIWindow alloc] initWithWindowScene:(UIWindowScene *)scene];
    self.window=window;
    UIViewController *root=[[UIViewController alloc] init];
    window.rootViewController=root;
    root.view.backgroundColor=UIColor.systemBackgroundColor;
    [window makeKeyAndVisible];
    if([[NSUserDefaults standardUserDefaults] boolForKey:LLInterrupted])[self showRecovery];
    else [self openPhone:nil];
}
- (void)openPhone:(id)sender {[self buildInterface:NO];}
- (void)showTopics:(id)sender {[self buildInterface:YES];}
- (void)browserMode:(id)sender {
    UIViewController *root=self.window.rootViewController;
    if(!root||root.presentedViewController)return;
    SFSafariViewController *fallback=[[SFSafariViewController alloc] initWithURL:[NSURL URLWithString:LLBrowser]];
    fallback.modalPresentationStyle=UIModalPresentationFullScreen;
    [root presentViewController:fallback animated:YES completion:nil];
}
- (void)showRecovery {
    if(!self.window)return;
    recovering=YES;
    LLInterruptedState(YES);
    LLResetContents();
    UIView *view=self.window.rootViewController.view;
    UILabel *title=[[UILabel alloc] init];
    title.text=@"LessonLeaf";title.font=[UIFont boldSystemFontOfSize:32];title.textAlignment=NSTextAlignmentCenter;
    UILabel *hint=[[UILabel alloc] init];
    hint.numberOfLines=0;hint.textAlignment=NSTextAlignmentCenter;hint.textColor=UIColor.secondaryLabelColor;
    hint.text=@"Opening your library was interrupted. Reconnect or use your downloaded syllabus.";
    UIButton *retry=[UIButton buttonWithType:UIButtonTypeSystem];
    [retry setTitle:@"Open library" forState:UIControlStateNormal];
    retry.backgroundColor=LLGreen(NO);
    [retry setTitleColor:UIColor.whiteColor forState:UIControlStateNormal];
    [retry addTarget:self action:@selector(openPhone:) forControlEvents:UIControlEventTouchUpInside];
    UIButton *local=[UIButton buttonWithType:UIButtonTypeSystem];
    [local setTitle:@"Browse offline syllabus" forState:UIControlStateNormal];
    [local addTarget:self action:@selector(showTopics:) forControlEvents:UIControlEventTouchUpInside];
    UIButton *backup=[UIButton buttonWithType:UIButtonTypeSystem];
    [backup setTitle:@"Use browser mode" forState:UIControlStateNormal];
    [backup addTarget:self action:@selector(browserMode:) forControlEvents:UIControlEventTouchUpInside];
    [[retry.heightAnchor constraintGreaterThanOrEqualToConstant:48] setActive:YES];
    [[local.heightAnchor constraintGreaterThanOrEqualToConstant:44] setActive:YES];
    [[backup.heightAnchor constraintGreaterThanOrEqualToConstant:44] setActive:YES];
    UIStackView *stack=[[UIStackView alloc] initWithArrangedSubviews:@[title,hint,retry,local,backup]];
    recovery=stack;stack.axis=UILayoutConstraintAxisVertical;stack.spacing=12;
    stack.translatesAutoresizingMaskIntoConstraints=NO;[view addSubview:stack];
    [[stack.leadingAnchor constraintEqualToAnchor:view.layoutMarginsGuide.leadingAnchor] setActive:YES];
    [[stack.trailingAnchor constraintEqualToAnchor:view.layoutMarginsGuide.trailingAnchor] setActive:YES];
    [[stack.centerYAnchor constraintEqualToAnchor:view.safeAreaLayoutGuide.centerYAnchor] setActive:YES];
}
- (void)buildInterface:(BOOL)offline {
    LLResetContents();
    recovering=NO;selected=0;
    LLInterruptedState(YES);
    UIView *view=self.window.rootViewController.view;
    UILayoutGuide *guide=view.safeAreaLayoutGuide;
    mainItems=@[LLItem(@"Home",@"house.fill",0),LLItem(@"Lessons",@"book.fill",1),
      LLItem(@"Add",@"plus.circle.fill",2),LLItem(@"Notes",@"note.text",3),LLItem(@"Saved",@"bookmark.fill",4)];
    loginItems=@[LLItem(@"Reconnect",@"arrow.clockwise",10),LLItem(@"Offline syllabus",@"book",11),LLItem(@"Browser mode",@"safari",12)];
    offlineItems=@[LLItem(@"Reconnect",@"arrow.clockwise",10),LLItem(@"Syllabus",@"book.fill",1),LLItem(@"Browser mode",@"safari",12)];
    tabs=[[UITabBar alloc] init];
    tabs.delegate=self;tabs.translucent=NO;tabs.tintColor=LLGreen(NO);
    tabs.items=loginItems;
    tabs.translatesAutoresizingMaskIntoConstraints=NO;[view addSubview:tabs];
    [[tabs.leadingAnchor constraintEqualToAnchor:view.leadingAnchor] setActive:YES];
    [[tabs.trailingAnchor constraintEqualToAnchor:view.trailingAnchor] setActive:YES];
    [[tabs.bottomAnchor constraintEqualToAnchor:guide.bottomAnchor] setActive:YES];
    barHeight=[tabs.heightAnchor constraintEqualToConstant:55];[barHeight setActive:YES];

    WKWebViewConfiguration *config=[WKWebViewConfiguration new];
    config.websiteDataStore=[WKWebsiteDataStore defaultDataStore];
    config.allowsInlineMediaPlayback=YES;
    channel=config.userContentController;
    [channel addScriptMessageHandler:self name:LLChannel];
#ifdef LL_FOCUS_ENABLED
    if (!offline) [channel addScriptMessageHandler:self name:@"leafFocus"];
#endif
    reader=[[WKWebView alloc] initWithFrame:view.bounds configuration:config];
    reader.navigationDelegate=self;
    reader.scrollView.contentInsetAdjustmentBehavior=UIScrollViewContentInsetAdjustmentNever;
    refresh=[[UIRefreshControl alloc] init];
    [refresh addTarget:self action:@selector(refresh:) forControlEvents:UIControlEventValueChanged];
    reader.scrollView.refreshControl=refresh;
    reader.translatesAutoresizingMaskIntoConstraints=NO;[view addSubview:reader];
    [[reader.topAnchor constraintEqualToAnchor:guide.topAnchor] setActive:YES];
    [[reader.leadingAnchor constraintEqualToAnchor:guide.leadingAnchor] setActive:YES];
    [[reader.trailingAnchor constraintEqualToAnchor:guide.trailingAnchor] setActive:YES];
    [[reader.bottomAnchor constraintEqualToAnchor:tabs.topAnchor] setActive:YES];
    UILabel *name=[[UILabel alloc] init];
    name.font=[UIFont boldSystemFontOfSize:28];name.textAlignment=NSTextAlignmentCenter;
    name.text=@"LessonLeaf";
    UIActivityIndicatorView *indicator=[[UIActivityIndicatorView alloc] initWithActivityIndicatorStyle:UIActivityIndicatorViewStyleMedium];
    [indicator startAnimating];
    launchView=[[UIStackView alloc] initWithArrangedSubviews:@[name,indicator]];
    launchView.axis=UILayoutConstraintAxisVertical;launchView.spacing=16;
    launchView.translatesAutoresizingMaskIntoConstraints=NO;[view addSubview:launchView];
    [[launchView.leadingAnchor constraintEqualToAnchor:view.layoutMarginsGuide.leadingAnchor] setActive:YES];
    [[launchView.trailingAnchor constraintEqualToAnchor:view.layoutMarginsGuide.trailingAnchor] setActive:YES];
    [[launchView.centerYAnchor constraintEqualToAnchor:guide.centerYAnchor] setActive:YES];
    if(offline){
        NSURL *url=[NSBundle.mainBundle URLForResource:@"Offline" withExtension:@"html"];
        if(!url){[self showRecovery];return;}
        [reader loadFileURL:url allowingReadAccessToURL:url.URLByDeletingLastPathComponent];
    }else [reader loadRequest:[NSURLRequest requestWithURL:[NSURL URLWithString:LLHome]]];
}
- (void)refresh:(id)control {
    [refresh endRefreshing];
    if(ready&&LLShell(reader.URL))
        [reader evaluateJavaScript:@"if(typeof phoneRefresh==='function'&&!document.querySelector('dialog[open]'))phoneRefresh()" completionHandler:nil];
}
- (void)tabBar:(UITabBar *)bar didSelectItem:(UITabBarItem *)item {
    if(bar!=tabs)return;
    NSInteger n=item.tag;
    if(n==10){[self openPhone:nil];return;}
    if(n==11){[self showTopics:nil];return;}
    if(n==12){[self browserMode:nil];return;}
    if(!ready||!LLShell(reader.URL)||n<0||n>4)return;
    if(!reader.URL.isFileURL)tabs.selectedItem=mainItems[selected];
    UISelectionFeedbackGenerator *feedback=[[UISelectionFeedbackGenerator alloc] init];
    [feedback selectionChanged];
    NSArray *commands=@[@"phoneTab(0)",@"phoneTab(1)",@"phoneTab(2)",@"phoneTab(3)",@"phoneTab(4)"];
    [reader evaluateJavaScript:commands[n] completionHandler:nil];
}
- (void)userContentController:(WKUserContentController *)c didReceiveScriptMessage:(WKScriptMessage *)message {
    if(c!=channel||message.webView!=reader||!message.frameInfo.isMainFrame||!LLShell(reader.URL))return;
    NSString *value=message.body;
    if(![value isKindOfClass:[NSString class]])return;
#ifdef LL_FOCUS_ENABLED
    if ([message.name isEqualToString:@"leafFocus"]) {
        WKSecurityOrigin *origin=message.frameInfo.securityOrigin;
        if(ready && LLSite(reader.URL) && [origin.host isEqualToString:LLHost] &&
           [origin.protocol isEqualToString:@"https"] && (!origin.port || origin.port==443) &&
           (!reader.URL.port || reader.URL.port.integerValue==443))
            [LLScreenTime handle:value presenter:self.window.rootViewController];
        return;
    }
#endif
    if([value isEqualToString:@"offline"]){[self showTopics:nil];return;}
    if([value isEqualToString:@"safari"]){LLExternal([NSURL URLWithString:LLBrowser]);return;}
    if([value isEqualToString:@"sheet"]){if(ready)LLShowBar(NO);return;}
    BOOL dark=[value hasPrefix:@"dark"];
    if(!dark&&![value hasPrefix:@"light"])return;
    NSInteger i=[value hasSuffix:@"1"]?1:[value hasSuffix:@"3"]?3:[value hasSuffix:@"4"]?4:0;
    BOOL local=reader.URL.isFileURL;
    if(!ready)tabs.items=local?offlineItems:mainItems;
    ready=YES;selected=local?1:i;
    LLInterruptedState(NO);LLShowBar(YES);
    self.window.overrideUserInterfaceStyle=dark?UIUserInterfaceStyleDark:UIUserInterfaceStyleLight;
    self.window.rootViewController.view.backgroundColor=dark?[UIColor colorWithRed:0.059 green:0.125 blue:0.114 alpha:1]:[UIColor colorWithRed:0.96 green:0.969 blue:0.96 alpha:1];
    tabs.tintColor=LLGreen(dark);
    tabs.selectedItem=local?offlineItems[1]:mainItems[i];
}
- (void)webView:(WKWebView *)web didStartProvisionalNavigation:(WKNavigation *)navigation {
    if(web!=reader)return;
#ifdef LL_FOCUS_ENABLED
    [LLScreenTime reset];
#endif
    ready=NO;LLShowBar(YES);tabs.items=loginItems;
}
- (void)webView:(WKWebView *)web didCommitNavigation:(WKNavigation *)navigation {
    if(web==reader){[launchView removeFromSuperview];launchView=nil;}
}
- (void)webView:(WKWebView *)web didFinishNavigation:(WKNavigation *)navigation {
    if(web!=reader)return;
    [refresh endRefreshing];
    if(LLLocal(web.URL))return;
    if(!LLShell(web.URL)){LLInterruptedState(NO);return;}
    NSURL *path=[NSBundle.mainBundle URLForResource:@"Client" withExtension:@"js"];
    NSString *launch=path?[NSString stringWithContentsOfURL:path encoding:NSUTF8StringEncoding error:NULL]:nil;
    if(!launch){[self showRecovery];return;}
    [web evaluateJavaScript:launch completionHandler:^(id result,NSError *error){
        if(web!=reader||!LLShell(web.URL))return;
        if(error&&!ready)[self showRecovery];
    }];
}
- (void)webView:(WKWebView *)web decidePolicyForNavigationAction:(WKNavigationAction *)action decisionHandler:(void (^)(WKNavigationActionPolicy))decide {
    if(action.targetFrame&&!action.targetFrame.isMainFrame){decide(WKNavigationActionPolicyAllow);return;}
    NSURL *url=action.request.URL;
    if(LLLocal(url)||[url.absoluteString isEqualToString:@"about:blank"]){decide(WKNavigationActionPolicyAllow);return;}
    if(![url.scheme isEqualToString:@"https"]){decide(WKNavigationActionPolicyCancel);return;}
    if(!action.targetFrame||[url.host isEqualToString:@"youtube.com"]||[url.host isEqualToString:@"youtu.be"]||[url.host hasSuffix:@".youtube.com"]||(LLSite(url)&&[url.path hasPrefix:@"/downloads"])){
        decide(WKNavigationActionPolicyCancel);LLExternal(url);return;
    }
    if(LLSite(url)&&[url.path isEqualToString:@"/"]){
        decide(WKNavigationActionPolicyCancel);
        [web loadRequest:[NSURLRequest requestWithURL:[NSURL URLWithString:LLHome]]];return;
    }
    decide(WKNavigationActionPolicyAllow);
}
- (void)webView:(WKWebView *)web didFailProvisionalNavigation:(WKNavigation *)nav withError:(NSError *)error {
    if(web==reader&&error.code!=-999&&!recovering)[self showRecovery];
}
- (void)webView:(WKWebView *)web didFailNavigation:(WKNavigation *)nav withError:(NSError *)error {
    if(web==reader&&error.code!=-999&&!recovering)[self showRecovery];
}
- (void)webViewWebContentProcessDidTerminate:(WKWebView *)web {
    if(web==reader&&!recovering)[self showRecovery];
}
#ifdef LL_FOCUS_ENABLED
- (void)sceneDidBecomeActive:(UIScene *)scene {[LLScreenTime reconcile];}
#endif
- (void)sceneDidDisconnect:(UIScene *)scene {LLResetContents();self.window=nil;}
@end
int main(int argc,char **argv){
    @autoreleasepool {return UIApplicationMain(argc,argv,nil,@"LLApplicationDelegate");}
}
