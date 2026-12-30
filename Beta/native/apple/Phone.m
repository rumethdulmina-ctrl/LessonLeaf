#define PHONE 1
#import "Apple.h"
// Render only the packaged, offline syllabus in WKWebView. Use the system
// Safari view for the web dashboard, Google OAuth, playback and sync.
@interface LeafPhone:UIViewController<WKNavigationDelegate>
@property(strong) NSURL *pending;
-(void)openPage:(NSURL*)url;
@end
static NSURL *destination(UIApplicationShortcutItem *item){
 NSString *type=item.type;
 if([type isEqualToString:@"syllabus"])return nil;
 if([type isEqualToString:@"add"])return [NSURL URLWithString:LEAF @"/phone?action=add"];
 if([type isEqualToString:@"focus"])return [NSURL URLWithString:LEAF @"/phone?action=focus"];
 if([type isEqualToString:@"resume"])return [NSURL URLWithString:LEAF @"/phone?action=resume"];
 return [NSURL URLWithString:LEAF @"/phone"];
}
@implementation LeafPhone
-(void)loadView{
 WKWebView *web=[[WKWebView alloc] initWithFrame:(CGRect){0} configuration:[WKWebViewConfiguration new]];
 self.view=web;web.navigationDelegate=self;
 NSURL *file=[[NSBundle mainBundle] URLForResource:@"Syllabus" withExtension:@"html"];
 [web loadFileURL:file allowingReadAccessToURL:file];
}
-(void)viewDidAppear:(BOOL)animated{
 [super viewDidAppear:animated];
 if(self.pending){NSURL *page=self.pending;self.pending=nil;[self openPage:page];}
}
-(void)openPage:(NSURL*)url{
 if(!url)return;
 SFSafariViewController *page=[[SFSafariViewController alloc] initWithURL:url];
 page.modalPresentationStyle=0;
 [self presentViewController:page animated:1 completion:nil];
}
-(void)webView:(WKWebView*)web decidePolicyForNavigationAction:(WKNavigationAction*)action decisionHandler:(void(^)(WKNavigationActionPolicy))decision{
 NSURL *url=action.request.URL;
 if(url.isFileURL){decision(1);return;}
 decision(0);
 if(action.navigationType==0 && [url.scheme isEqualToString:@"https"] &&
    [url.host isEqualToString:@"lessonleaf-google-beta.netlify.app"] && [url.path isEqualToString:@"/phone"]){
  [self openPage:url];
 }
}
@end
@interface LLStudySceneDelegate:UIResponder<UIWindowSceneDelegate>
@property(strong,nonatomic) UIWindow *window;
@property(strong,nonatomic) LeafPhone *home;
@end
@implementation LLStudySceneDelegate
-(void)scene:(UIScene*)scene willConnectToSession:(UISceneSession*)session options:(UISceneConnectionOptions*)options{
 self.window=[[UIWindow alloc] initWithWindowScene:(UIWindowScene*)scene];
 self.home=[LeafPhone new];self.home.pending=destination(options.shortcutItem);
 self.window.rootViewController=self.home;
 [self.window makeKeyAndVisible];
}
-(void)windowScene:(UIWindowScene*)scene performActionForShortcutItem:(UIApplicationShortcutItem*)item completionHandler:(void(^)(BOOL))done{
 NSURL *url=destination(item);
 if(self.home.presentedViewController){
  self.home.pending=url;[self.home dismissViewControllerAnimated:0 completion:nil];
 }else [self.home openPage:url];
 done(1);
}
@end
@interface LLApp:UIResponder<UIApplicationDelegate>
@end
@implementation LLApp
-(UISceneConfiguration*)application:(UIApplication*)app configurationForConnectingSceneSession:(UISceneSession*)session options:(UISceneConnectionOptions*)options{
 UISceneConfiguration *config=[[UISceneConfiguration alloc] initWithName:@"Library" sessionRole:session.role];
 config.delegateClass=[LLStudySceneDelegate class];return config;
}
@end
int main(int argc,char **argv){@autoreleasepool{return UIApplicationMain(argc,argv,nil,@"LLApp");}}
