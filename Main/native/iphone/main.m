#define PHONE 1
#ifdef LEAF_CROSS_BUILD
#import "../apple/Interfaces.h"
#else
#import <UIKit/UIKit.h>
#import <sys/stat.h>
#import <WebKit/WebKit.h>
#if defined(LL_SCREEN_TIME)
#import "LessonLeaf-Swift.h"
#define LL_FOCUS_ENABLED 1
#endif
#endif

#import "../apple/Device.h"
static NSString *const LLHome=@"https://lessonleaf-study-4r8k.workspace-739348.chatgpt.site/phone/app";
@interface LLRoot : UIViewController
@end
@implementation LLRoot
- (BOOL)prefersStatusBarHidden {return YES;}
- (BOOL)prefersHomeIndicatorAutoHidden {return YES;}
@end
@interface LLStudySceneDelegate : UIResponder <UIWindowSceneDelegate,WKNavigationDelegate,WKScriptMessageHandler>
@property (strong, nonatomic) UIWindow *window;
@property(strong,nonatomic) LLDevice *device;
@property(strong,nonatomic) WKWebView *reader;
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

static void LLExternal(NSURL *url){
    if([url.scheme isEqualToString:@"https"])
        [UIApplication.sharedApplication openURL:url options:[NSDictionary dictionary] completionHandler:nil];
}
@implementation LLStudySceneDelegate
- (void)scene:(UIScene *)scene willConnectToSession:(UISceneSession *)session options:(UISceneConnectionOptions *)options {
    if (![scene isKindOfClass:[UIWindowScene class]])return;
    UIWindow *window=[[UIWindow alloc] initWithWindowScene:(UIWindowScene *)scene];
    self.window=window;
    UIViewController *root=[[LLRoot alloc] init];
    window.rootViewController=root;
    root.view.backgroundColor=UIColor.blackColor;
    [window makeKeyAndVisible];
    LLDevice *device=[LLDevice new];
    self.device=device;
    device.home=LLHome;
    WKWebViewConfiguration *config=[WKWebViewConfiguration new];
    config.websiteDataStore=WKWebsiteDataStore.defaultDataStore;
    config.allowsInlineMediaPlayback=YES;
    [config.userContentController addScriptMessageHandler:device name:@"leafDevice"];
    [config.userContentController addScriptMessageHandler:device name:@"leafEdge"];
    [config.userContentController addScriptMessageHandler:device name:@"leafInstant"];
    [config.userContentController addScriptMessageHandler:device name:@"leafDashboard"];
#ifdef LL_FOCUS_ENABLED
    [config.userContentController addScriptMessageHandler:self name:@"leafFocus"];
#endif
    // Draw under the system bars. CSS insets only the controls, in either orientation.
    WKWebView *web=[[WKWebView alloc] initWithFrame:root.view.bounds configuration:config];
    self.reader=web;
    device.web=web;
    web.navigationDelegate=self;
    web.opaque=NO;
    web.autoresizingMask=UIViewAutoresizingFlexibleWidth|UIViewAutoresizingFlexibleHeight;
    web.scrollView.contentInsetAdjustmentBehavior=UIScrollViewContentInsetAdjustmentNever;
    [root.view addSubview:web];
    [device show];
    [web loadRequest:[NSURLRequest requestWithURL:[NSURL URLWithString:LLHome]]];
}
- (void)userContentController:(WKUserContentController *)c didReceiveScriptMessage:(WKScriptMessage *)message {
#ifdef LL_FOCUS_ENABLED
    if(self.device.connected&&[message.name isEqualToString:@"leafFocus"]&&
       LLOrigin(message,self.reader)&&[self.reader.URL.path isEqualToString:@"/phone/app"])
        [LLScreenTime handle:message.body presenter:self.window.rootViewController];
#endif
}
- (void)webView:(WKWebView *)web didStartProvisionalNavigation:(WKNavigation *)navigation {
    self.device.loaded=self.device.connected=NO;
#ifdef LL_FOCUS_ENABLED
    [LLScreenTime reset];
#endif
}
- (void)webView:(WKWebView *)web didFinishNavigation:(WKNavigation *)navigation {
    if(!LLSite(web.URL)||(![web.URL.path isEqualToString:@"/phone/app"]&&![web.URL.path isEqualToString:@"/phone"])||[web.URL.query isEqualToString:@"demo=1"]){
        [self.device dismiss];
    }
}
- (void)webView:(WKWebView *)web decidePolicyForNavigationAction:(WKNavigationAction *)action decisionHandler:(void (^)(WKNavigationActionPolicy))decide {
    if(action.targetFrame&&!action.targetFrame.isMainFrame){decide(WKNavigationActionPolicyAllow);return;}
    NSURL *url=action.request.URL;
    if([url.absoluteString isEqualToString:@"about:blank"]){decide(WKNavigationActionPolicyAllow);return;}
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
    if(error.code!=-999)[self.device failed];
}
- (void)webView:(WKWebView *)web didFailNavigation:(WKNavigation *)nav withError:(NSError *)error {
    if(error.code!=-999)[self.device failed];
}
- (void)webViewWebContentProcessDidTerminate:(WKWebView *)web {
    self.device.loaded=self.device.connected=NO;
    [self.device show];
    [web loadRequest:[NSURLRequest requestWithURL:[NSURL URLWithString:LLHome]]];
}
#ifdef LL_FOCUS_ENABLED
- (void)sceneDidBecomeActive:(UIScene *)scene {[LLScreenTime reconcile];}
#endif
- (void)sceneDidDisconnect:(UIScene *)scene {
    [self.device dismiss];
    [self.reader.configuration.userContentController removeScriptMessageHandlerForName:@"leafDevice"];
    [self.reader.configuration.userContentController removeScriptMessageHandlerForName:@"leafEdge"];
    [self.reader.configuration.userContentController removeScriptMessageHandlerForName:@"leafInstant"];
    [self.reader.configuration.userContentController removeScriptMessageHandlerForName:@"leafDashboard"];
#ifdef LL_FOCUS_ENABLED
    [self.reader.configuration.userContentController removeScriptMessageHandlerForName:@"leafFocus"];
    [LLScreenTime reset];
#endif
    self.reader.navigationDelegate=nil;
    self.reader=nil;self.device=nil;self.window=nil;
}
@end
int main(int argc,char **argv){
    @autoreleasepool {return UIApplicationMain(argc,argv,nil,@"LLApplicationDelegate");}
}
