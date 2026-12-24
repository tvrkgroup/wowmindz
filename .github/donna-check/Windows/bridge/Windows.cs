// SPDX-License-Identifier: GPL-3.0-or-later
using System;
using System.IO;
using System.Collections;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Linq;
using System.Management;
using System.Net;
using System.Net.NetworkInformation;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Automation;
using System.Windows.Forms;
using Microsoft.Win32;

namespace Donna {
    static partial class WindowOps {
        internal delegate bool Visitor(IntPtr h,IntPtr arg);
        delegate void WindowEvent(IntPtr hook,uint ev,IntPtr h,int obj,int id,uint thread,uint time);
        [StructLayout(LayoutKind.Sequential)] internal struct Rect {
            public int left, top,right,bottom;
            public Rectangle Box =>Rectangle.FromLTRB(left,top,right,bottom);
        }
        [StructLayout(LayoutKind.Sequential)] struct Placement {
            public int length,flags,show;
            public Point min,max;
            public Rect normal;
        }
        [DllImport("user32")] static extern bool EnumWindows(Visitor v, IntPtr state);
        [DllImport("user32",CharSet=CharSet.Unicode)] static extern int GetWindowText(IntPtr h,StringBuilder b,int n);
        [DllImport("user32",CharSet=CharSet.Unicode)] static extern int GetClassName(IntPtr h,StringBuilder b,int n);
        [DllImport("user32")] static extern bool IsWindowVisible(IntPtr h);
        [DllImport("user32")] static extern bool IsIconic(IntPtr h);
        [DllImport("user32")] static extern bool IsZoomed(IntPtr h);
        [DllImport("user32")] static extern bool IsWindow(IntPtr h);
        [DllImport("user32")] static extern bool IsHungAppWindow(IntPtr h);
        [DllImport("user32")] static extern IntPtr GetForegroundWindow();
        [DllImport("user32")] static extern bool SetForegroundWindow(IntPtr h);
        [DllImport("user32")] static extern bool ShowWindowAsync(IntPtr h,int cmd);
        [DllImport("user32")] static extern bool GetWindowRect(IntPtr h,out Rect r);
        [DllImport("user32")] static extern bool GetWindowPlacement(IntPtr h,ref Placement p);
        [DllImport("user32")] static extern bool SetWindowPlacement(IntPtr h,ref Placement p);
        [DllImport("user32")] static extern int GetWindowLong(IntPtr h,int slot);
        [DllImport("user32")] static extern uint GetWindowThreadProcessId(IntPtr h,out int pid);
        [DllImport("user32")] static extern bool SetWindowPos(IntPtr h,IntPtr top,int x,int y,int w,int height,uint options);
        [DllImport("user32")] static extern bool PostMessage(IntPtr h,int m,IntPtr w,IntPtr l);
        [DllImport("dwmapi")] static extern int DwmGetWindowAttribute(IntPtr h,int key,out int value,int count);
        [DllImport("dwmapi",EntryPoint="DwmGetWindowAttribute")] static extern int DwmRect(IntPtr h,int key,out Rect value,int count);
        [DllImport("user32")] static extern IntPtr SetWinEventHook(uint first,uint last,IntPtr mod,WindowEvent onEvent,uint pid,uint tid,uint flags);
        [DllImport("user32")] static extern bool UnhookWinEvent(IntPtr hook);
        [DllImport("user32")] static extern IntPtr WindowFromPoint(Point p);
        [DllImport("user32")] static extern IntPtr GetAncestor(IntPtr hwnd,uint option);
        [DllImport("user32")] static extern IntPtr GetShellWindow();
        [DllImport("user32")] static extern IntPtr GetDesktopWindow();
        [DllImport("user32")] static extern uint GetDpiForWindow(IntPtr h);
        [DllImport("kernel32")] static extern int GetCurrentProcessId();
        [DllImport("user32")] static extern bool GetCursorPos(out Point p);
        [DllImport("user32")] static extern IntPtr MonitorFromPoint(Point p,uint flags);
        [DllImport("shcore")] static extern int GetDpiForMonitor(IntPtr h,int mode,out uint dpi,out uint y);
        static int parentPid=0;
        static readonly WindowEvent onEvent=Changed;
        static IntPtr eventHook, moveHook, minimizeHook;
        static System.Windows.Forms.Timer debounce;
        static HashSet<string> blocked=new HashSet<string>();
        static readonly HashSet<string> noWindows=new HashSet<string>{"WorkerW","Progman","Shell_TrayWnd","Shell_SecondaryTrayWnd","Windows.UI.Core.CoreWindow","XamlExplorerHostIslandWindow","DV2ControlHost","SysShadow","tooltips_class32"};
        static string Class(IntPtr h) {var b=new StringBuilder(256);GetClassName(h,b,b.Capacity);return b.ToString();}
        static string Title(IntPtr h) {var b=new StringBuilder(421);GetWindowText(h,b,b.Capacity);return b.ToString();}
        static int Pid(IntPtr h) {GetWindowThreadProcessId(h,out var n);return n;}
        static string ProcessName(int p) {try{using(var proc=Process.GetProcessById(p))return proc.ProcessName;}catch{return "";}}
        internal static string ForegroundName() => ProcessName(Pid(GetForegroundWindow()));
        internal static void Parent(int p){if(p>0 && parentPid==0)parentPid=p;}
        internal static bool DesktopAt(Point p){
            IntPtr w=WindowFromPoint(p);
            IntPtr root=GetAncestor(w,2);
            string name=Class(root);
            return name=="WorkerW"||name=="Progman"||root==GetShellWindow()||root==GetDesktopWindow();
        }
        static bool Candidate(IntPtr h,int pid){
            if(pid<=0||pid==parentPid||pid==GetCurrentProcessId()||!IsWindowVisible(h))return false;
            if((GetWindowLong(h,-20)&0x80)!=0||noWindows.Contains(Class(h)))return false;
            return DwmGetWindowAttribute(h,14,out int hidden,4)!=0||hidden==0;
        }
        internal static string[] FullScreens(){
            var found=new HashSet<string>();
            var visited=new HashSet<string>();
            var screens=Screen.AllScreens;
            EnumWindows((h,unused)=>{
                if(IsIconic(h)||!Candidate(h,Pid(h))||!GetWindowRect(h,out Rect rect))return true;
                var area=rect.Box;
                if(area.Width<180||area.Height<120)return true;
                if(DwmRect(h,9,out Rect actual,16)==0)area=actual.Box;
                foreach(var s in screens){
                    var b=s.Bounds;
                    if(visited.Contains(s.DeviceName)||!area.Contains(b.Left+b.Width/2,b.Top+b.Height/2))continue;
                    visited.Add(s.DeviceName);
                    if(!IsZoomed(h)&&area.Left<=b.Left+2&&area.Top<=b.Top+2&&area.Right>=b.Right-2&&area.Bottom>=b.Bottom-2)found.Add(s.DeviceName);
                }
                return visited.Count<screens.Length;
            },IntPtr.Zero);
            blocked=found;
            return found.ToArray();
        }
        internal static bool Full(Point p)=>blocked.Contains(Screen.FromPoint(p).DeviceName);
        static void Changed(IntPtr hook,uint ev,IntPtr h,int obj,int id,uint thread,uint time){
            if(h==IntPtr.Zero||debounce==null)return;
            debounce.Stop();debounce.Start();
        }
        internal static void Start(){
            debounce=new System.Windows.Forms.Timer{Interval=90};
            debounce.Tick+=(_,__)=>{debounce.Stop();var prev=blocked;var set=FullScreens();Shelf.Check();if(!prev.SetEquals(blocked))Host.Event("fullscreen",set);};
            eventHook=SetWinEventHook(3,3,IntPtr.Zero,onEvent,0,0,2);
            moveHook=SetWinEventHook(11,11,IntPtr.Zero,onEvent,0,0,2);
            minimizeHook=SetWinEventHook(22,23,IntPtr.Zero,onEvent,0,0,2);
            FullScreens();
        }
        internal static void Stop(){Shelf.Stop();if(minimizeHook!=IntPtr.Zero)UnhookWinEvent(minimizeHook);if(eventHook!=IntPtr.Zero)UnhookWinEvent(eventHook);if(moveHook!=IntPtr.Zero)UnhookWinEvent(moveHook);debounce?.Dispose();debounce=null;}
        internal static uint DpiAt(Point point){
            return GetDpiForMonitor(MonitorFromPoint(point,2),0,out var dpi,out var y)==0?dpi:96;
        }
        internal static object Monitors() => Screen.AllScreens.Select(s=>{
            var b=s.Bounds;var a=s.WorkingArea;
            var m=MonitorFromPoint(new Point(b.Left+8,b.Top+8),2);
            if(GetDpiForMonitor(m,0,out uint dpi,out uint _y)!=0)dpi=96;
            return new {name=s.DeviceName,primary=s.Primary,x=b.Left,y=b.Top,w=b.Width,h=b.Height,workHeight=a.Height,workWidth=a.Width,dpi};
        }).ToArray();
        static string Token(IntPtr h)=>h.ToInt64().ToString()+"."+Pid(h).ToString();
        static IntPtr Window(string id){
            var parts=id.Split('.');
            if(parts.Length!=2 || !long.TryParse(parts[0],out long raw))throw new Exception("Select an open window.");
            var h=new IntPtr(raw);
            if(!IsWindow(h)||Token(h)!=id||!Candidate(h,Pid(h))||IsHungAppWindow(h))throw new Exception("This window is no longer available.");
            return h;
        }
        internal static object List(){
            var results=new List<object>();
            IntPtr active=GetForegroundWindow();
            EnumWindows((h,arg)=>{
                int pid=Pid(h);
                if(!Candidate(h,pid)||!GetWindowRect(h,out Rect r)||r.Box.Width<32)return true;
                string title=Title(h).Trim();
                if(title.Length<1)return true;
                var a=r.Box;
                results.Add(new {id=Token(h),title,app=ProcessName(pid),pid,monitor=Screen.FromHandle(h).DeviceName,active=h==active,min=IsIconic(h),max=IsZoomed(h),x=a.X,y=a.Y,width=a.Width,height=a.Height});
                return results.Count<160;
            },IntPtr.Zero);
            return results.ToArray();
        }
        static readonly Stack<Dictionary<string,Placement>> undo=new Stack<Dictionary<string,Placement>>();
        static void Save(IEnumerable<IntPtr> windows){
            var prior=new Dictionary<string,Placement>();
            foreach(var h in windows){
                var placement=new Placement{length=Marshal.SizeOf(typeof(Placement))};
                if(GetWindowPlacement(h,ref placement))prior[Token(h)]=placement;
            }
            if(prior.Count==0)throw new Exception("Windows did not report a restorable position.");
            if(undo.Count>=32){var keep=undo.Take(24).Reverse().ToArray();undo.Clear();foreach(var k in keep)undo.Push(k);}
            undo.Push(prior);
        }
        internal static object Undo(){
            int count=0;
            if(undo.Count==0)throw new Exception("No earlier window layout in this session.");
            var prior=undo.Pop();
            foreach(var pair in prior)try{var p=pair.Value;if(SetWindowPlacement(Window(pair.Key),ref p))count++;}catch(InvalidOperationException){}catch(Exception){}
            return count;
        }
        static Screen Monitor(string name, IntPtr window)=>Screen.AllScreens.FirstOrDefault(s=>s.DeviceName==name)??Screen.FromHandle(window);
        static void Move(IntPtr h,Rectangle r){
            if(IsZoomed(h)||IsIconic(h))ShowWindowAsync(h,9);
            if(!SetWindowPos(h,IntPtr.Zero,r.X,r.Y,Math.Max(128,r.Width),Math.Max(96,r.Height),0x4014))
                throw new Exception("Windows declined this layout change.");
        }
        internal static object Manage(Args a){
            var h=Window(a.S("id"));var cmd=a.S("cmd");
            switch(cmd){
                case "focus":if(IsIconic(h))ShowWindowAsync(h,9);return SetForegroundWindow(h);
                case "close":return PostMessage(h,0x0010,IntPtr.Zero,IntPtr.Zero);
                case "minimise":Save(new[]{h});ShowWindowAsync(h,6);return true;
                case "maximise":Save(new[]{h});ShowWindowAsync(h,IsZoomed(h)?9:3);return true;
            }
            var s=Monitor(a.S("monitor"),h);
            var b=s.WorkingArea;int w=b.Width/2,d=b.Height/2;
            var r=b;
            switch(cmd){
                case "left":r.Width=w;break;
                case "right":r.X+=w;r.Width-=w;break;
                case "top":r.Height=d;break;
                case "bottom":r.Y+=d;r.Height-=d;break;
                case "topLeft":r.Width=w;r.Height=d;break;
                case "topRight":r.X+=w;r.Width-=w;r.Height=d;break;
                case "bottomLeft":r.Y+=d;r.Height-=d;r.Width=w;break;
                case "bottomRight":r.X+=w;r.Width-=w;r.Y+=d;r.Height-=d;break;
                case "centre":r.Inflate(-b.Width/8,-b.Height/10);break;
                case "fill":break;
                case "move":
                    GetWindowRect(h,out var cur);
                    int width=Math.Min(b.Width,cur.Box.Width),height=Math.Min(b.Height,cur.Box.Height);
                    r=new Rectangle(b.X+(b.Width-width)/2,b.Y+(b.Height-height)/2,width,height);
                    break;
                default:throw new ArgumentException("Unknown window action.");
            }
            Save(new[]{h});Move(h,r);return true;
        }
        internal static object Layout(Args a){
            var selected=a.List("ids").Distinct().Select(Window).Take(8).ToArray();
            if(selected.Length<2)throw new Exception("Select at least two windows.");
            var b=Monitor(a.S("monitor"),selected[0]).WorkingArea;
            var kind=a.One("kind","columns","rows","grid","swap");
            if(kind=="swap"){
                if(selected.Length!=2||!GetWindowRect(selected[0],out var l)||!GetWindowRect(selected[1],out var r))throw new Exception("Choose two windows to swap.");
                Save(selected);Move(selected[0],r.Box);Move(selected[1],l.Box);return true;
            }
            int cols=kind=="rows"?1:kind=="columns"?selected.Length:(int)Math.Ceiling(Math.Sqrt(selected.Length));
            int rows=(int)Math.Ceiling((double)selected.Length/cols);
            Save(selected);
            for(int i=0;i<selected.Length;i++){
                int col=i%cols,row=i/cols,n=Math.Min(cols,selected.Length-row*cols);
                Move(selected[i],Rectangle.FromLTRB(b.Left+col*b.Width/n,b.Top+row*b.Height/rows,b.Left+(col+1)*b.Width/n,b.Top+(row+1)*b.Height/rows));
            }
            return true;
        }
        // A user-selected window, once. Skip editable and password subtrees, even when nested.
        internal static object Read(Args a){
            var h=Window(a.S("id"));
            var root=AutomationElement.FromHandle(h);
            var lines=new List<string>();
            var items=new List<object>();var seen=new HashSet<string>();
            var walker=TreeWalker.ControlViewWalker;var stop=Stopwatch.StartNew();
            int visited=0,chars=0;
            void Scan(AutomationElement el, int depth){
                if(el==null||depth>20||stop.ElapsedMilliseconds>2600||visited++>500||chars>10000)return;
                try{
                    var info=el.Current;
                    if(info.IsPassword||info.IsOffscreen||info.ControlType==ControlType.Edit||info.ControlType==ControlType.ComboBox)return;
                    if(info.ControlType==ControlType.Text||info.ControlType==ControlType.Button||info.ControlType==ControlType.Hyperlink||info.ControlType==ControlType.MenuItem||info.ControlType==ControlType.ListItem||info.ControlType==ControlType.TabItem){
                        string str=(info.Name??"").Trim();
                        if(str.Length>1&&str.Length<=1200){
                            if(seen.Add(str)){lines.Add(str);chars+=str.Length;}
                            var rect=info.BoundingRectangle;
                            if(!rect.IsEmpty && rect.Width>3&&rect.Height>3 && items.Count<90)
                                items.Add(new {name=str.Substring(0,Math.Min(120,str.Length)),x=(int)rect.X,y=(int)rect.Y,w=(int)rect.Width,h=(int)rect.Height});
                        }
                    }
                    var child=walker.GetFirstChild(el);
                    while(child!=null && stop.ElapsedMilliseconds<=2600 && visited<=500 && chars<=10000){
                        Scan(child,depth+1);child=walker.GetNextSibling(child);
                    }
                }catch(ElementNotAvailableException){}catch(InvalidOperationException){}
            }
            Scan(root,0);
            if(h!=Window(a.S("id")))throw new Exception("Window changed. Choose it again.");
            return new {title=Title(h),text=string.Join("\n",lines),items};
        }
    }
}
