#import "Apple.h"
static void openLibrary(NSString *action){
 NSString *url=[LEAF @"/desktop" stringByAppendingString:action];
 NSString *paths[]={@"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
 @"/Applications/Brave Browser.app/Contents/MacOS/Brave Browser",
 @"/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge"};
 for(int i=0;i<3;i++){
  if(![[NSFileManager defaultManager] isExecutableFileAtPath:paths[i]])continue;
  NSTask *task=[NSTask new];
  task.launchPath=paths[i];task.arguments=@[ [@"--app=" stringByAppendingString:url] ];
  if([task launchAndReturnError:0])return;
 }
 [[NSWorkspace sharedWorkspace] openURL:[NSURL URLWithString:url]];
}
@interface LeafMacDelegate:NSObject<NSApplicationDelegate>
@end
@implementation LeafMacDelegate
-(void)library:(id)sender{openLibrary(@"");}
-(void)resume:(id)sender{openLibrary(@"?action=resume");}
-(void)add:(id)sender{openLibrary(@"?action=add");}
-(void)find:(id)sender{openLibrary(@"?action=find");}
-(void)focus:(id)sender{openLibrary(@"?action=focus");}
-(void)syllabus:(id)sender{
 [[NSWorkspace sharedWorkspace] openURL:[[NSBundle mainBundle] URLForResource:@"Syllabus" withExtension:@"html"]];
}
-(NSMenu*)applicationDockMenu:(NSApplication*)app{
 NSMenu *choices=[[NSMenu alloc] initWithTitle:@"LessonLeaf Beta"];
 [choices addItemWithTitle:@"Open library" action:@selector(library:) keyEquivalent:@"o"].target=self;
 [choices addItemWithTitle:@"Resume lesson" action:@selector(resume:) keyEquivalent:@"r"].target=self;
 [choices addItemWithTitle:@"Find recordings" action:@selector(find:) keyEquivalent:@"f"].target=self;
 [choices addItemWithTitle:@"Add recording" action:@selector(add:) keyEquivalent:@"n"].target=self;
 [choices addItemWithTitle:@"Focus timer" action:@selector(focus:) keyEquivalent:@"t"].target=self;
 [choices addItemWithTitle:@"Offline syllabus" action:@selector(syllabus:) keyEquivalent:@"s"].target=self;
 return choices;
}
-(void)applicationDidFinishLaunching:(id)event{
 NSApplication *app=[NSApplication sharedApplication];
 NSMenu *bar=[NSMenu new],*menu=[self applicationDockMenu:app];
 [menu addItemWithTitle:@"Quit LessonLeaf Beta" action:@selector(terminate:) keyEquivalent:@"q"];
 [bar addItemWithTitle:@"LessonLeaf Beta" action:(SEL)0 keyEquivalent:@""].submenu=menu;
 app.mainMenu=bar;openLibrary(@"");
}
-(BOOL)applicationShouldHandleReopen:(NSApplication*)app hasVisibleWindows:(BOOL)visible{
 openLibrary(@"");return 1;
}
@end
int main(void){
 @autoreleasepool{
  NSApplication *app=[NSApplication sharedApplication];
  static LeafMacDelegate *delegate;
  delegate=[LeafMacDelegate new];app.delegate=delegate;
  [app setActivationPolicy:0];[app run];
 }
 return 0;
}
