// Compile-time declarations only. The OS supplies all implementations.
// Normal Apple SDK builds do not use this file.
#define nil ((id)0)
#define NULL ((void*)0)
#define YES ((BOOL)1)
#define NO ((BOOL)0)
typedef long NSInteger;
typedef unsigned long NSUInteger;
#ifdef __arm64__
typedef _Bool BOOL;
#else
typedef signed char BOOL;
#endif
typedef struct {double width,height;} NSSize;
typedef struct {struct{double x,y;} origin; NSSize size;} CGRect;
typedef CGRect NSRect;
enum { NSCachesDirectory=13,NSApplicationSupportDirectory=14,NSUserDomainMask=1,NSUTF8StringEncoding=4,
 NSDataWritingAtomic=1,NSDataWritingFileProtectionComplete=0x20000000,
 WKNavigationActionPolicyCancel=0,WKNavigationActionPolicyAllow=1,WKNavigationTypeLinkActivated=0 };
extern int chmod(const char *,unsigned short);
__attribute__((objc_root_class))
@interface NSObject
+ (instancetype)alloc;
+ (instancetype)new;
+ (Class)class;
- (instancetype)init;
- (BOOL)isEqual:(id)obj;
- (BOOL)isKindOfClass:(Class)type;
- (BOOL)respondsToSelector:(SEL)sel;
@end
@class NSData,NSArray,NSString,NSDictionary,NSError,NSURLRequest,WKWebView,WKNavigation,WKWindowFeatures,NSNotification;
@interface NSString:NSObject
+(instancetype)stringWithContentsOfFile:(NSString*)file encoding:(NSUInteger)e error:(NSError**)err;
-(NSString*)stringByAppendingPathComponent:(NSString*)s;
-(NSString*)stringByAppendingString:(NSString*)s;
-(BOOL)isEqualToString:(NSString*)s;
-(BOOL)hasPrefix:(NSString*)s;
-(BOOL)hasSuffix:(NSString*)s;
-(NSString*)substringFromIndex:(NSUInteger)n;
-(NSString*)stringByReplacingOccurrencesOfString:(NSString*)a withString:(NSString*)b;
-(NSData*)dataUsingEncoding:(NSUInteger)e;
@property(readonly) NSUInteger length;
@property(readonly) const char *fileSystemRepresentation;
@end
@interface NSNumber:NSObject
+(instancetype)numberWithBool:(BOOL)value;
@property(readonly) NSInteger integerValue;
@end
@interface NSDictionary:NSObject
+(instancetype)dictionary;
-(id)objectForKey:(id)key;
@end
@interface NSArray:NSObject
@property(readonly) id firstObject;
@end
extern NSArray* NSSearchPathForDirectoriesInDomains(NSUInteger,NSUInteger,BOOL);
@interface NSData:NSObject
+(instancetype)dataWithContentsOfFile:(NSString*)file;
-(NSString*)base64EncodedStringWithOptions:(NSUInteger)options;
-(BOOL)writeToFile:(NSString*)file options:(NSUInteger)flags error:(NSError**)err;
@end
@interface NSJSONSerialization:NSObject
+(id)JSONObjectWithData:(NSData*)data options:(NSUInteger)opts error:(NSError**)err;
@end
@interface NSFileManager:NSObject
+(instancetype)defaultManager;
-(BOOL)removeItemAtPath:(NSString*)path error:(NSError**)err;
-(BOOL)createDirectoryAtPath:(NSString*)path withIntermediateDirectories:(BOOL)flag attributes:(NSDictionary*)attrs error:(NSError**)err;
@end
@interface NSBundle:NSObject
+(instancetype)mainBundle;
-(NSString*)pathForResource:(NSString*)name ofType:(NSString*)ext;
@end
@interface NSError:NSObject
@property(readonly) NSInteger code;
@end
extern NSString *const NSURLIsExcludedFromBackupKey;
@interface NSURL:NSObject
+(instancetype)fileURLWithPath:(NSString*)path;
-(BOOL)setResourceValue:(id)value forKey:(NSString*)key error:(NSError**)err;
+(instancetype)URLWithString:(NSString*)url;
@property(readonly) NSString *scheme,*host,*path,*query,*absoluteString;
@property(readonly) NSNumber *port;
@end
@interface NSURLRequest:NSObject
+(instancetype)requestWithURL:(NSURL*)url;
@property(readonly) NSURL *URL;
@end
#ifdef PHONE
enum {UIScrollViewContentInsetAdjustmentNever=2,UIViewAutoresizingFlexibleWidth=2,UIViewAutoresizingFlexibleHeight=16,UIUserInterfaceStyleDark=2,UIUserInterfaceStyleLight=1};
@protocol UIWindowSceneDelegate @end
@protocol UIApplicationDelegate @end
@interface UIResponder:NSObject @end
@interface UISceneConnectionOptions:NSObject @end
@interface UISceneSession:NSObject
@property(readonly) NSString *role;
@end
@interface UISceneConfiguration:NSObject
-(instancetype)initWithName:(NSString*)name sessionRole:(NSString*)role;
@property Class delegateClass;
@end
@interface UIScene:NSObject @end
@interface UIWindowScene:UIScene @end
@interface UIApplication:UIResponder
+(instancetype)sharedApplication;
-(void)openURL:(NSURL*)url options:(NSDictionary*)opts completionHandler:(void(^)(BOOL))block;
@end
@interface UIColor:NSObject
+(instancetype)blackColor;
@end
@class UIWindow;
@interface UIView:UIResponder
@property(readonly) CGRect bounds;
@property(readonly) UIView *superview;
@property(readonly) UIWindow *window;
@property(strong) UIColor *backgroundColor;
@property NSUInteger autoresizingMask;
@property BOOL opaque;
-(void)addSubview:(UIView*)child;
-(void)removeFromSuperview;
@end
@interface UIScrollView:UIView
@property NSInteger contentInsetAdjustmentBehavior;
@end
@interface UIViewController:UIResponder
@property(strong) UIView *view;
@end
@interface UIWindow:UIView
-(instancetype)initWithWindowScene:(UIWindowScene*)scene;
@property(strong) UIViewController *rootViewController;
@property NSInteger overrideUserInterfaceStyle;
-(void)makeKeyAndVisible;
@end
@interface UISelectionFeedbackGenerator:NSObject
-(void)selectionChanged;
@end
extern int UIApplicationMain(int,char**,NSString*,NSString*);
#define LLView UIView
#else
#define NSMakeRect(x,y,w,h) ((NSRect){{x,y},{w,h}})
#define NSMakeSize(w,h) ((NSSize){w,h})
enum {NSViewWidthSizable=2,NSViewHeightSizable=16,NSWindowStyleMaskTitled=1,NSWindowStyleMaskClosable=2,NSWindowStyleMaskMiniaturizable=4,NSWindowStyleMaskResizable=8,NSBackingStoreBuffered=2,NSApplicationActivationPolicyRegular=0,NSImageScaleProportionallyUpOrDown=3,NSAlertSecondButtonReturn=1001};
@protocol NSApplicationDelegate @end
@class NSWindow,NSMenu;
@interface NSView:NSObject
-(instancetype)initWithFrame:(CGRect)rect;
@property(readonly) CGRect bounds;
@property(readonly) NSView *superview;
@property(readonly) NSWindow *window;
@property NSUInteger autoresizingMask;
-(void)addSubview:(NSView*)child;
-(void)removeFromSuperview;
@end
@interface NSWindow:NSObject
-(instancetype)initWithContentRect:(CGRect)rect styleMask:(NSUInteger)s backing:(NSUInteger)b defer:(BOOL)d;
@property BOOL releasedWhenClosed;
@property NSSize contentMinSize;
@property(copy) NSString *title;
@property(readonly) NSView *contentView;
-(void)center;
-(BOOL)makeFirstResponder:(id)sender;
-(BOOL)setFrameAutosaveName:(NSString*)name;
-(void)makeKeyAndOrderFront:(id)sender;
-(void)close;
@end
@interface NSScreen:NSObject
+(instancetype)mainScreen;
@property(readonly) CGRect visibleFrame;
@end
@interface NSApplication:NSObject
+(instancetype)sharedApplication;
@property(weak) id delegate;
@property(strong) NSMenu *mainMenu,*windowsMenu;
-(BOOL)setActivationPolicy:(NSInteger)policy;
-(void)run;
-(void)activateIgnoringOtherApps:(BOOL)flag;
@end
@interface NSMenuItem:NSObject
-(instancetype)initWithTitle:(NSString*)title action:(SEL)a keyEquivalent:(NSString*)k;
+(instancetype)separatorItem;
@property(strong) NSMenu *submenu;
@property(weak) id target;
@end
@interface NSMenu:NSObject
-(instancetype)initWithTitle:(NSString*)title;
-(void)addItem:(NSMenuItem*)item;
@end
@interface NSWorkspace:NSObject
+(instancetype)sharedWorkspace;
-(BOOL)openURL:(NSURL*)url;
@end
@interface NSPasteboard:NSObject
+(instancetype)generalPasteboard;
-(NSInteger)clearContents;
-(BOOL)setString:(NSString*)s forType:(NSString*)t;
@end
@interface NSAlert:NSObject
@property(copy) NSString *messageText,*informativeText;
@property(strong) NSView *accessoryView;
-(id)addButtonWithTitle:(NSString*)t;
-(NSInteger)runModal;
@end
@interface NSImage:NSObject
+(instancetype)imageNamed:(NSString*)name;
@end
@interface NSImageView:NSView
@property(strong) NSImage *image;
@property NSUInteger imageScaling;
@end
#define LLView NSView
#endif
typedef NSInteger WKNavigationActionPolicy;
@protocol WKNavigationDelegate @end
@protocol WKUIDelegate @end
@protocol WKScriptMessageHandler @end
@interface WKSecurityOrigin:NSObject
@property(readonly) NSString *protocol,*host;
@property(readonly) NSInteger port;
@end
@interface WKFrameInfo:NSObject
@property(readonly,getter=isMainFrame) BOOL mainFrame;
@property(readonly) WKSecurityOrigin *securityOrigin;
@end
@interface WKScriptMessage:NSObject
@property(readonly) WKFrameInfo *frameInfo;
@property(readonly) WKWebView *webView;
@property(readonly) NSString *name;
@property(readonly) id body;
@end
@interface WKNavigationAction:NSObject
@property(readonly) NSURLRequest *request;
@property(readonly) WKFrameInfo *targetFrame;
@property(readonly) NSInteger navigationType;
@end
@interface WKUserContentController:NSObject
-(void)addScriptMessageHandler:(id)handler name:(NSString*)name;
-(void)removeScriptMessageHandlerForName:(NSString*)name;
@end
@interface WKWebsiteDataStore:NSObject
+(instancetype)defaultDataStore;
+(instancetype)nonPersistentDataStore;
@end
@interface WKPreferences:NSObject
@property BOOL elementFullscreenEnabled;
@end
@interface WKWebViewConfiguration:NSObject
@property(strong) WKWebsiteDataStore *websiteDataStore;
@property BOOL allowsInlineMediaPlayback;
@property(readonly) WKUserContentController *userContentController;
@property(readonly) WKPreferences *preferences;
@end
@interface WKWebView:LLView
-(instancetype)initWithFrame:(CGRect)rect configuration:(WKWebViewConfiguration*)config;
@property(weak) id navigationDelegate,UIDelegate;
@property(readonly) NSURL *URL;
@property(readonly) WKWebViewConfiguration *configuration;
@property(readonly,getter=isLoading) BOOL loading;
@property BOOL allowsBackForwardNavigationGestures;
@property(readonly) BOOL canGoBack,canGoForward;
@property double pageZoom;
#ifdef PHONE
@property(readonly) UIScrollView *scrollView;
#endif
-(id)loadHTMLString:(NSString*)html baseURL:(NSURL*)url;
-(id)loadRequest:(NSURLRequest*)req;
-(void)evaluateJavaScript:(NSString*)js completionHandler:(void(^)(id,NSError*))handler;
-(id)reload;
-(id)goBack;
-(id)goForward;
@end
