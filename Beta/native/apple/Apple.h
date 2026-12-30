// Minimal declarations for a cross-build. Use the Apple SDK on a Mac.
#ifndef LEAF_CROSS_BUILD
#import <Foundation/Foundation.h>
#ifdef PHONE
#import <UIKit/UIKit.h>
#import <WebKit/WebKit.h>
#import <SafariServices/SafariServices.h>
#else
#import <AppKit/AppKit.h>
#endif
#else
#define nil ((id)0)
typedef long NSInteger;
typedef unsigned long NSUInteger;
typedef _Bool BOOL;
typedef struct {struct{double x,y;} origin; struct{double width,height;}size;} CGRect;
__attribute__((objc_root_class))
@interface NSObject
+ (instancetype)alloc;
+ (instancetype)new;
+ (Class)class;
- (instancetype)init;
@end
@interface NSString:NSObject
-(BOOL)isEqualToString:(NSString*)other;
-(NSString*)stringByAppendingString:(NSString*)other;
@end
@interface NSURL:NSObject
+(instancetype)URLWithString:(NSString*)url;
@property(readonly) NSString *scheme,*host,*path,*absoluteString;
@property(readonly) BOOL isFileURL;
@end
@interface NSBundle:NSObject
+(instancetype)mainBundle;
-(NSURL*)URLForResource:(NSString*)resource withExtension:(NSString*)ext;
@end
@interface NSArray:NSObject
+(instancetype)arrayWithObjects:(const id[])objects count:(NSUInteger)cnt;
@end
#ifdef PHONE
@interface UIResponder:NSObject @end
@protocol UIWindowSceneDelegate @end
@protocol UIApplicationDelegate @end
@protocol WKNavigationDelegate @end
@interface UIApplicationShortcutItem:NSObject
@property(readonly) NSString *type;
@end
@interface UISceneConnectionOptions:NSObject
@property(readonly) UIApplicationShortcutItem *shortcutItem;
@end
@interface UISceneSession:NSObject
@property(readonly) NSString *role;
@end
@interface UISceneConfiguration:NSObject
-(instancetype)initWithName:(NSString*)name sessionRole:(NSString*)role;
@property Class delegateClass;
@end
@interface UIScene:NSObject @end
@interface UIWindowScene:UIScene @end
@interface UIApplication:UIResponder @end
@interface UIView:UIResponder
@property CGRect frame;
@property(readonly) CGRect bounds;
@property NSUInteger autoresizingMask;
-(void)addSubview:(UIView*)view;
@end
@interface UIViewController:UIResponder
@property(strong) UIView *view;
@property NSInteger modalPresentationStyle;
@property(readonly) UIViewController *presentedViewController;
-(void)viewDidAppear:(BOOL)animated;
-(void)presentViewController:(UIViewController*)c animated:(BOOL)animated completion:(void(^)(void))block;
-(void)dismissViewControllerAnimated:(BOOL)animated completion:(void(^)(void))block;
@end
@interface UIWindow:UIView
-(instancetype)initWithWindowScene:(UIWindowScene*)scene;
@property(strong) UIViewController *rootViewController;
-(void)makeKeyAndVisible;
@end
@interface SFSafariViewController:UIViewController
-(instancetype)initWithURL:(NSURL*)url;
@end
@interface NSURLRequest:NSObject
@property(readonly) NSURL *URL;
@end
@interface WKNavigationAction:NSObject
@property(readonly) NSURLRequest *request;
@property(readonly) NSInteger navigationType;
@end
typedef NSInteger WKNavigationActionPolicy;
@interface WKWebViewConfiguration:NSObject @end
@interface WKWebView:UIView
-(instancetype)initWithFrame:(CGRect)rect configuration:(WKWebViewConfiguration*)config;
@property(weak) id navigationDelegate;
-(id)loadFileURL:(NSURL*)file allowingReadAccessToURL:(NSURL*)resource;
@end
extern int UIApplicationMain(int,char**,NSString*,NSString*);
#else
@protocol NSApplicationDelegate @end
@interface NSApplication:NSObject
+(instancetype)sharedApplication;
@property(weak) id delegate;
@property(strong) id mainMenu;
-(BOOL)setActivationPolicy:(NSInteger)policy;
-(void)run;
@end
@interface NSMenuItem:NSObject
@property(strong) id submenu;
@property(weak) id target;
@end
@interface NSMenu:NSObject
-(instancetype)initWithTitle:(NSString*)title;
-(NSMenuItem*)addItemWithTitle:(NSString*)name action:(SEL)action keyEquivalent:(NSString*)key;
@end
@interface NSWorkspace:NSObject
+(instancetype)sharedWorkspace;
-(BOOL)openURL:(NSURL*)url;
@end
@interface NSFileManager:NSObject
+(instancetype)defaultManager;
-(BOOL)isExecutableFileAtPath:(NSString*)path;
@end
@interface NSTask:NSObject
@property(copy) NSString *launchPath;
@property(copy) NSArray *arguments;
-(BOOL)launchAndReturnError:(id*)err;
@end
#endif
#endif
#define LEAF @"https://lessonleaf-google-beta.netlify.app"
