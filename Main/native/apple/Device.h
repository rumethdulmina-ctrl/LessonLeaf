// One protected local copy, separate from cloud backups on iPhone. No cookies or login information in the reader.
static NSString *const LLHost=@"lessonleaf-study-4r8k.workspace-739348.chatgpt.site";
static BOOL LLSite(NSURL *url) {
    return [url.scheme isEqualToString:@"https"] && [url.host isEqualToString:LLHost] &&
        (!url.port || url.port.integerValue==443);
}
static BOOL LLOrigin(WKScriptMessage *m,WKWebView *web) {
    WKSecurityOrigin *origin=m.frameInfo.securityOrigin;
    return web && m.webView==web && m.frameInfo.isMainFrame && LLSite(web.URL) &&
      [origin.protocol isEqualToString:@"https"] && [origin.host isEqualToString:LLHost] &&
      (!origin.port || origin.port==443) && [m.body isKindOfClass:NSString.class];
}

@interface LLDevice : NSObject <WKScriptMessageHandler>
@property(nonatomic,weak) WKWebView *web;
@property(nonatomic,strong) WKWebView *cover;
@property(nonatomic,copy) NSString *home,*scope,*file,*legacy,*resumeView;
@property(nonatomic) BOOL connected,loaded;
@end

@implementation LLDevice
- (void)dismiss {
    [self.cover.configuration.userContentController removeScriptMessageHandlerForName:@"leafStartup"];
    [self.cover removeFromSuperview];
    self.cover=nil;
    self.resumeView=nil;
}
- (void)clear {
    self.scope=nil;
    if(self.legacy)[NSFileManager.defaultManager removeItemAtPath:self.legacy error:NULL];
    [[NSFileManager defaultManager] removeItemAtPath:self.file error:NULL];
}
- (void)show {
    if(self.cover)return;
    self.connected=NO;
    NSString *dir=NSSearchPathForDirectoriesInDomains(NSCachesDirectory,NSUserDomainMask,YES).firstObject;
    dir=[dir stringByAppendingPathComponent:@"app.lessonleaf.study.local"];
#ifdef PHONE
    self.legacy=[dir stringByAppendingPathComponent:@"library-v1.json"];
    NSString *support=NSSearchPathForDirectoriesInDomains(NSApplicationSupportDirectory,NSUserDomainMask,YES).firstObject;
    NSString *target=[support stringByAppendingPathComponent:@"app.lessonleaf.study.local"];
    if([NSFileManager.defaultManager createDirectoryAtPath:target withIntermediateDirectories:YES attributes:nil error:NULL] &&
       [[NSURL fileURLWithPath:target] setResourceValue:[NSNumber numberWithBool:YES] forKey:NSURLIsExcludedFromBackupKey error:NULL]){
        dir=target;
    }else self.legacy=nil;
#endif
    [NSFileManager.defaultManager createDirectoryAtPath:dir withIntermediateDirectories:YES attributes:nil error:NULL];
    chmod(dir.fileSystemRepresentation,0700);
    self.file=[dir stringByAppendingPathComponent:@"library-v1.json"];
    NSData *data=[NSData dataWithContentsOfFile:self.file];
#ifdef PHONE
    if(self.legacy){
        if(!data){
            data=[NSData dataWithContentsOfFile:self.legacy];
            if(data && [data writeToFile:self.file options:NSDataWritingAtomic|NSDataWritingFileProtectionComplete error:NULL]){
                chmod(self.file.fileSystemRepresentation,0600);
                [NSFileManager.defaultManager removeItemAtPath:self.legacy error:NULL];
            }
        }else [NSFileManager.defaultManager removeItemAtPath:self.legacy error:NULL];
    }
#endif
    NSString *source=[NSBundle.mainBundle pathForResource:@"Reader" ofType:@"html"];
    NSString *html=[NSString stringWithContentsOfFile:source encoding:NSUTF8StringEncoding error:NULL];
    if(!html)return;
    NSString *encoded=[data base64EncodedStringWithOptions:0] ?: @"";
    WKWebViewConfiguration *config=[WKWebViewConfiguration new];
    config.websiteDataStore=WKWebsiteDataStore.nonPersistentDataStore;
    [config.userContentController addScriptMessageHandler:self name:@"leafStartup"];
    WKWebView *local=[[WKWebView alloc] initWithFrame:self.web.superview.bounds configuration:config];
    self.cover=local;
    local.autoresizingMask=self.web.autoresizingMask;
#ifdef PHONE
    local.scrollView.contentInsetAdjustmentBehavior=UIScrollViewContentInsetAdjustmentNever;
    local.opaque=NO;
#endif
    [self.web.superview addSubview:local];
    [local loadHTMLString:[html stringByReplacingOccurrencesOfString:@"__LOCAL_PAYLOAD__" withString:encoded] baseURL:nil];
}
- (void)failed {
    if(self.connected)return;
    [self show];
}
- (void)userContentController:(WKUserContentController *)controller didReceiveScriptMessage:(WKScriptMessage *)m {
    if(!m.frameInfo.isMainFrame || ![m.body isKindOfClass:NSString.class])return;
    NSString *value=m.body;
    if(self.cover && m.webView==self.cover && [m.name isEqualToString:@"leafStartup"]){
        if([value isEqualToString:@"skin-dark"]||[value isEqualToString:@"skin-light"]){
#ifdef PHONE
            self.web.window.overrideUserInterfaceStyle=[value hasSuffix:@"dark"]?UIUserInterfaceStyleDark:UIUserInterfaceStyleLight;
#endif
            return;
        }
        if(self.connected)return;
#ifdef PHONE
        if([value hasPrefix:@"tab:"]){
            self.resumeView=nil;
            if([value isEqualToString:@"tab:focus"])self.resumeView=@"window.leafContinue?.('focus')";
            if([value isEqualToString:@"tab:ranking"])self.resumeView=@"window.leafContinue?.('ranking')";
            if([value isEqualToString:@"tab:video"])self.resumeView=@"window.leafContinue?.('video')";
            if([value isEqualToString:@"tab:chat"])self.resumeView=@"window.leafContinue?.('chat')";
            if([value isEqualToString:@"tab:add"])self.resumeView=@"window.leafContinue?.('add')";
            if([value isEqualToString:@"tab:lessons"])self.resumeView=@"window.leafContinue?.('lessons')";
            if([value isEqualToString:@"tab:notes"])self.resumeView=@"window.leafContinue?.('notes')";
            if([value isEqualToString:@"tab:saved"])self.resumeView=@"window.leafContinue?.('saved')";
            if([value isEqualToString:@"tab:week"])self.resumeView=@"window.leafContinue?.('week')";
            if([value isEqualToString:@"tab:resume"])self.resumeView=@"window.leafContinue?.('resume')";
            return;
        }
#endif
        if(!self.loaded && !self.web.loading && [value isEqualToString:@"poll"]){
            [self.web loadRequest:[NSURLRequest requestWithURL:[NSURL URLWithString:self.home]]];
        }
        return;
    }
    if(![m.name isEqualToString:@"leafDevice"]||!LLOrigin(m,self.web))return;
    NSString *path=self.web.URL.path;
    if(![path isEqualToString:@"/phone/app"]&&![path isEqualToString:@"/phone"]&&
       ![path isEqualToString:@"/"]&&![path isEqualToString:@"/desktop"])return;
    if([value isEqualToString:@"login"]||[value isEqualToString:@"clear"]){
        [self clear];
        [self dismiss];
    }else if([value hasPrefix:@"account:"]){
        NSString *scope=[value substringFromIndex:8];
        if(scope.length!=32&&scope.length!=64)return;
        NSData *data=[NSData dataWithContentsOfFile:self.file];
        id old=data?[NSJSONSerialization JSONObjectWithData:data options:0 error:NULL]:nil;
        if(data&&(![old isKindOfClass:NSDictionary.class]||![scope isEqual:[old objectForKey:@"scope"]])){
            [self clear];[self dismiss];
        }
        self.scope=scope;
        self.loaded=YES;
    }else if([value hasPrefix:@"save:"] && self.scope && value.length<=16777216){
        NSData *data=[[value substringFromIndex:5] dataUsingEncoding:NSUTF8StringEncoding];
        id snapshot=[NSJSONSerialization JSONObjectWithData:data options:0 error:NULL];
        if(![snapshot isKindOfClass:NSDictionary.class]||![self.scope isEqual:[snapshot objectForKey:@"scope"]]||
           ![[snapshot objectForKey:@"rows"] isKindOfClass:NSArray.class])return;
        NSUInteger options=NSDataWritingAtomic;
#ifdef PHONE
        options|=NSDataWritingFileProtectionComplete;
#endif
        BOOL ok=[data writeToFile:self.file options:options error:NULL];
        if(ok){
            chmod(self.file.fileSystemRepresentation,0600);
            if(self.legacy)[NSFileManager.defaultManager removeItemAtPath:self.legacy error:NULL];
        }
#ifdef PHONE
        [self.web evaluateJavaScript:ok?@"window.leafStored?.(true)":@"window.leafStored?.(false)" completionHandler:nil];
#endif
    }else if([value isEqualToString:@"ready"]){
        self.connected=YES;
#ifdef PHONE
        if(self.resumeView&&self.scope)[self.web evaluateJavaScript:self.resumeView completionHandler:nil];
#endif
        [self dismiss];
    }else if([value isEqualToString:@"lost"]){
        self.connected=NO;
        [self failed];
    }
#ifdef PHONE
    else if([value isEqualToString:@"dark"]||[value isEqualToString:@"light"]){
        if(!self.cover)self.web.window.overrideUserInterfaceStyle=[value isEqualToString:@"dark"]?UIUserInterfaceStyleDark:UIUserInterfaceStyleLight;
    }else if([value isEqualToString:@"tap"]){
        [[UISelectionFeedbackGenerator new] selectionChanged];
    }
#endif
}
@end
