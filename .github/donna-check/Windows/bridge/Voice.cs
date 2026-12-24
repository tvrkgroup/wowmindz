// SPDX-License-Identifier: GPL-3.0-or-later
using System;
using System.Collections.Generic;
using System.Linq;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Text.RegularExpressions;
using System.Windows.Automation;
using System.Windows.Automation.Text;
using System.Drawing;
using System.Drawing.Imaging;
using System.Windows.Forms;
using System.IO;
using System.Threading.Tasks;

namespace Donna {
    // Opt in. Sample only right Control and right Alt. Leave modifier combinations and AltGr alone.
    sealed class VoiceKeys {
        [DllImport("user32")] static extern short GetAsyncKeyState(int code);
        readonly Timer clock=new Timer{Interval=48};
        int held;
        uint eventTime;
        long started,lastTap;
        bool fired,skip;
        public VoiceKeys(){clock.Tick+=Poll;}
        static bool Down(int code)=>(GetAsyncKeyState(code)&0x8000)!=0;
        public bool Enable(bool enabled){
            clock.Enabled=enabled;held=0;fired=false;lastTap=0;skip=enabled&&(Down(0xa3)||Down(0xa5));return enabled;
        }
        void Poll(object sender,EventArgs e){
            int k=Down(0xa3)?0xa3:Down(0xa5)?0xa5:0;
            long now=DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();
            if(skip){if(k==0)skip=false;return;}
            if(held!=0&&held!=k){
                if(fired)Host.Event("voiceUp",new {intent=held==0xa5?"dictate":"command"});
                else if(held==0xa3&&now-started<=245){
                    if(lastTap!=0&&now-lastTap<=350){lastTap=0;Host.Event("voiceDown",new {kind="continuous",intent="command"});}
                    else lastTap=now;
                }
                held=0;fired=false;
            }
            if(k==0)return;
            if(held==0){held=k;started=now;eventTime=Host.LastInput();}
            if(!fired&&(Host.LastInput()!=eventTime||Down(0xa2)||Down(0xa4)||Down(0x10)||Down(0x5b)||Down(0x5c)||(Down(0xa3)&&Down(0xa5)))){
                held=0;skip=true;lastTap=0;return;
            }
            if(!fired&&now-started>=180){
                fired=true;lastTap=0;
                Host.Event("voiceDown",new {kind="hold",intent=k==0xa5?"dictate":"command"});
            }
        }
    }
    static partial class WindowOps {
        [DllImport("kernel32.dll")] static extern bool IsProcessorFeaturePresent(uint feature);
        // Windows checks that the processor and OS both permit using AVX2.
        internal static bool HasAvx2(){return IsProcessorFeaturePresent(40);}
        static readonly object editGuard=new object();
        sealed class Editor {
            public string Token,WindowID,Title,Name;
            public AutomationElement Field;
            public TextPatternRange Range;
            public IntPtr Child;
            public int Start,End;
            public long Timestamp;
        }
        [DllImport("user32.dll",CharSet=CharSet.Unicode,SetLastError=true,EntryPoint="SendMessageTimeoutW")]
        static extern IntPtr QuerySelection(IntPtr child,uint message,out int start,out int end,uint flags,uint ms,out IntPtr result);
        // Bind the selection too. No field contents are collected at activation.
        static bool RangeMatches(Editor ed,AutomationElement el,IntPtr win,bool capture){
            var child=new IntPtr(el.Current.NativeWindowHandle);
            if(child!=IntPtr.Zero&&Pid(child)==Pid(win)&&(child==win||GetAncestor(child,2)==win)&&Regex.IsMatch(Class(child),@"^(Edit|RichEdit(20|50)?[AW]?|RichEditD2DPT|WindowsForms10\.EDIT\..+)$",RegexOptions.IgnoreCase)){
                if(QuerySelection(child,0xb0,out int start,out int end,2,200,out _)==IntPtr.Zero||start<0||end<start)return false;
                if(capture){ed.Child=child;ed.Start=start;ed.End=end;return true;}
                return ed.Child==child&&ed.Start==start&&ed.End==end;
            }
            if(!el.TryGetCurrentPattern(TextPattern.Pattern,out var raw))return false;
            var selections=((TextPattern)raw).GetSelection();
            if(selections.Length!=1)return false;
            if(capture){ed.Range=selections[0].Clone();return true;}
            return ed.Range!=null&&ed.Range.Compare(selections[0]);
        }
        static Editor activeEditor;
        static long NowMs=>DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();
        static readonly Regex restricted=new Regex(@"(?:password|passcode|passkey|pin code|verification code|security code|credit card|private key|access token|one.time code|recovery code|\bcvv\b|authenticator|keepass|1password|bitwarden|keychain|credential|command prompt|powershell|terminal|cmd\.exe|ssh|elevated|administrator|regedit|script host)",RegexOptions.IgnoreCase|RegexOptions.CultureInvariant);
        static bool IsRestricted(IntPtr h){
            var exe=ProcessName(Pid(h));
            return restricted.IsMatch(exe+" "+Title(h))||new[]{"pwsh","cmd","conhost","winlogon","consent","mstsc","runas","wscript","cscript","bash","wsl","mmc","logonui"}.Contains(exe,StringComparer.OrdinalIgnoreCase);
        }
        static bool SafeField(AutomationElement el,IntPtr win){
            if(el==null)return false;
            var f=el.Current;
            if(f.IsPassword||!f.IsEnabled||f.IsOffscreen||!f.HasKeyboardFocus||f.ProcessId!=Pid(win)||restricted.IsMatch(f.Name+" "+f.AutomationId))return false;
            if(f.ControlType!=ControlType.Edit&&f.ControlType!=ControlType.Document)return false;
            if(el.TryGetCurrentPattern(ValuePattern.Pattern,out object value)&&((ValuePattern)value).Current.IsReadOnly)return false;
            if(f.ControlType==ControlType.Document&&!el.TryGetCurrentPattern(TextPattern.Pattern,out _))return false;
            return true;
        }
        internal static object CaptureEditor(){
            var h=GetForegroundWindow();
            var next=new Editor{Timestamp=NowMs,Token=Guid.NewGuid().ToString("N")};
            lock(editGuard)activeEditor=next;
            if(Candidate(h,Pid(h))&&!IsRestricted(h)&&!IsHungAppWindow(h)&&!IsIconic(h)){
                next.WindowID=Token(h);next.Title=Title(h).Trim();
                next.Name=ProcessName(Pid(h));
                try{
                    var el=AutomationElement.FocusedElement;
                    if(GetForegroundWindow()==h&&SafeField(el,h)&&RangeMatches(next,el,h,true))next.Field=el;
                }catch{}
            }
            return new {handle=next.Token,target=next.Name??"",id=next.WindowID??"",title=next.Title??"",editable=next.Field!=null};
        }
        internal static void ClearEditor(){lock(editGuard)activeEditor=null;}
        static Editor Verified(Args a,bool field){
            Editor ed;lock(editGuard)ed=activeEditor;
            if(ed==null||a.S("handle")!=ed.Token||!field&&string.IsNullOrEmpty(ed.WindowID)||field&&ed.Field==null||NowMs-ed.Timestamp>120000)
                throw new Exception(field?"Focus an editable field and use a voice shortcut, or copy the text.":"Use F9 over the window you want to control.");
            var h=Window(ed.WindowID);
            if(GetForegroundWindow()!=h&&a.B("restore")){
                if(!SetForegroundWindow(h))throw new Exception("Return to the original editor first.");
                System.Threading.Thread.Sleep(95);
            }
            if(GetForegroundWindow()!=h||IsRestricted(h)||ed.Title!=Title(h).Trim())throw new Exception("The window changed. Nothing inserted.");
            if(field){
                var el=AutomationElement.FocusedElement;
                if(!SafeField(el,h)||!Automation.Compare(el,ed.Field))throw new Exception("The editor changed. Copy the text instead.");
                if(!RangeMatches(ed,el,h,false))throw new Exception("The insertion point moved. Copy the text instead.");
            }
            return ed;
        }
        internal static object Selection(Args a){
            var ed=Verified(a,true);
            if(!ed.Field.TryGetCurrentPattern(TextPattern.Pattern,out var raw))throw new Exception("Select text in a supported editor.");
            var ranges=((TextPattern)raw).GetSelection();
            if(ranges.Length!=1)throw new Exception("Select a single range.");
            var selected=ranges[0].GetText(1300);
            Verified(a,true);
            return new {text=selected};
        }
        [DllImport("user32.dll",CharSet=CharSet.Unicode,SetLastError=true,EntryPoint="SendMessageTimeoutW")]
        static extern IntPtr ReplaceRange(IntPtr h,uint msg,IntPtr undo,string value,uint flags,uint timeout,out IntPtr result);
        // Address Edit/RichEdit directly. For other applications preserve the exact selection with
        // UI Automation ValuePattern. Never emit a global keystroke, Paste, Enter or Send.
        internal static object Insert(Args a){
            string text=a.S("text");
            if(text.Length<1||text.Length>30000||text.IndexOf('\0')>=0)throw new Exception("Choose a shorter passage.");
            var ed=Verified(a,true);
            var window=Window(ed.WindowID);
            var el=ed.Field;
            var child=new IntPtr(el.Current.NativeWindowHandle);
            if(ed.Child!=IntPtr.Zero&&ed.Child==child){
                if(!el.TryGetCurrentPattern(ValuePattern.Pattern,out var val)||((ValuePattern)val).Current.IsReadOnly)throw new Exception("Copy this text to the editor.");
                Verified(a,true);
                if(ReplaceRange(child,0x00c2,new IntPtr(1),text.Replace("\r\n","\n").Replace("\n","\r\n"),2,1200,out _)==IntPtr.Zero)
                    throw new Exception("The editor did not confirm insertion. Check the field before retrying.");
            }else{
                if(!el.TryGetCurrentPattern(ValuePattern.Pattern,out var vp)||!el.TryGetCurrentPattern(TextPattern.Pattern,out var tp))
                    throw new Exception("This editor does not support safe insertion. Use Copy.");
                var v=(ValuePattern)vp;var t=(TextPattern)tp;
                var current=v.Current.Value;
                if(current.Length>30000||v.Current.IsReadOnly||current!=t.DocumentRange.GetText(30001))throw new Exception("This editor needs manual paste.");
                var selection=t.GetSelection();
                if(selection.Length!=1)throw new Exception("Click a single insertion point first.");
                var before=t.DocumentRange.Clone();var after=t.DocumentRange.Clone();
                before.MoveEndpointByRange(TextPatternRangeEndpoint.End,selection[0],TextPatternRangeEndpoint.Start);
                after.MoveEndpointByRange(TextPatternRangeEndpoint.Start,selection[0],TextPatternRangeEndpoint.End);
                var prefix=before.GetText(30001);var suffix=after.GetText(30001);
                if(prefix+selection[0].GetText(30001)+suffix!=current)throw new Exception("The text changed. Use Copy.");
                Verified(a,true);
                var now=t.GetSelection();
                if(now.Length!=1||!now[0].Compare(selection[0])||v.Current.Value!=current)throw new Exception("The selection changed. Nothing inserted.");
                v.SetValue(prefix+text+suffix);
            }
            ClearEditor();return new {text="Inserted into "+ed.Name};
        }
        internal static object VoiceLocate(Args a){
            var h=Window(a.S("id"));
            string name=a.S("name").Trim(),title=a.S("title");
            bool search=a.B("activate")&&Regex.IsMatch(name,@"^search (?:box|field|bar|input)$",RegexOptions.IgnoreCase);
            if(name.Length<1||name.Length>90||restricted.IsMatch(name)||IsRestricted(h)||IsIconic(h))throw new Exception("Select an ordinary, visible window.");
            var timer=Stopwatch.StartNew();
            void Validate(){
                if(timer.ElapsedMilliseconds>3400||Window(a.S("id"))!=h||IsIconic(h)||Title(h).Trim()!=title)
                    throw new Exception("The selected window changed. Try again.");
            }
            Validate();
            var root=AutomationElement.FromHandle(h);
            var walker=TreeWalker.ControlViewWalker;
            var found=new List<AutomationElement>();int count=0;bool incomplete=false;
            void Scan(AutomationElement e,int depth){
                if(e==null||found.Count>1||incomplete)return;
                if(depth>18||++count>550||timer.ElapsedMilliseconds>3100){incomplete=true;return;}
                var v=e.Current;
                if(v.IsOffscreen||v.IsPassword)return;
                if(search){
                    if(v.ControlType==ControlType.Edit){
                        if(v.IsEnabled&&!v.BoundingRectangle.IsEmpty&&!restricted.IsMatch(v.Name+" "+v.AutomationId)&&
                           Regex.IsMatch(v.Name.Trim(),@"^search(?: (?:box|field|bar|input))?(?:…|\.\.\.)?$",RegexOptions.IgnoreCase))found.Add(e);
                        return;
                    }
                    for(var c=walker.GetFirstChild(e);c!=null&&count<=550&&timer.ElapsedMilliseconds<=3100;c=walker.GetNextSibling(c))Scan(c,depth+1);
                    return;
                }
                if(v.ControlType==ControlType.Edit)return;
                if(v.Name.Trim().Equals(name,StringComparison.OrdinalIgnoreCase)&&v.IsEnabled&&!v.BoundingRectangle.IsEmpty){
                    found.Add(e);return;
                }
                for(var c=walker.GetFirstChild(e);c!=null&&count<=550&&timer.ElapsedMilliseconds<=3100;c=walker.GetNextSibling(c))Scan(c,depth+1);
            }
            Scan(root,0);Validate();
            if(incomplete||timer.ElapsedMilliseconds>3100)throw new Exception("I couldn't check every visible label in time. Use the control directly.");
            if(found.Count!=1)throw new Exception(found.Count==0?"I couldn't find that exact label.":"More than one control has that label.");
            var selected=found[0];var info=selected.Current;var box=info.BoundingRectangle;
            if(search){
                if(count>550||timer.ElapsedMilliseconds>3100)throw new Exception("Select the search field directly.");
                if(!SetForegroundWindow(h)&&GetForegroundWindow()!=h)throw new Exception("Bring the app forward first.");
                Validate();
                if(GetForegroundWindow()!=h||selected.Current.Name!=info.Name||selected.Current.BoundingRectangle!=box||selected.Current.IsPassword)throw new Exception("The field changed.");
                selected.SetFocus();
                System.Threading.Thread.Sleep(120);
                Validate();
                if(GetForegroundWindow()!=h||!Automation.Compare(selected,AutomationElement.FocusedElement)||!SafeField(selected,h))throw new Exception("Select the search field directly.");
                return new {focused=true};
            }
            if(a.B("activate")){
                if(!Regex.IsMatch(name,@"^(?:back|forward|next tab|previous tab|play|pause|previous track|next track|home|library|history|sidebar|zoom in|zoom out|expand|collapse|show more|show less|search|refresh|reload|mute|unmute|help|settings|view|favorites|favourites|bookmarks|reviews|read more|chapters|contents|table of contents|details|overview)$",RegexOptions.IgnoreCase)||info.ControlType!=ControlType.Button)
                    throw new Exception("Use Find to highlight this label and click it yourself.");
                if(!SetForegroundWindow(h)&&GetForegroundWindow()!=h)throw new Exception("Bring the window forward first.");
                if(!selected.TryGetCurrentPattern(InvokePattern.Pattern,out var op))throw new Exception("Use this button directly.");
                Validate();
                if(GetForegroundWindow()!=h||selected.Current.Name!=info.Name||selected.Current.BoundingRectangle!=box)throw new Exception("The control moved.");
                ((InvokePattern)op).Invoke();
            }
            return new {x=box.Left,y=box.Top,width=box.Width,height=box.Height};
        }
    }

    // Explicit one-shot region picker. Read only the user-drawn rectangle after the overlay is gone.
    sealed class VoiceRegion:Form {
        Point? anchor;
        Rectangle area;
        readonly TaskCompletionSource<object> done=new TaskCompletionSource<object>(TaskCreationOptions.RunContinuationsAsynchronously);
        readonly Timer expiry=new Timer{Interval=45000};
        static VoiceRegion active;
        public static void Cancel(){if(active!=null&&!active.IsDisposed)active.Close();}
        public static Task<object> SelectArea(){
            if(active!=null)throw new Exception("Finish your selection first.");
            active=new VoiceRegion();active.Show();active.Activate();return active.done.Task;
        }
        VoiceRegion(){
            StartPosition=FormStartPosition.Manual;Bounds=SystemInformation.VirtualScreen;
            TopMost=true;DoubleBuffered=true;ShowInTaskbar=false;FormBorderStyle=FormBorderStyle.None;
            BackColor=Color.Black;Opacity=.34;Cursor=Cursors.Cross;
            KeyDown+=(_,e)=>{if(e.KeyCode==Keys.Escape)Close();};
            MouseDown+=(_,e)=>{if(e.Button!=MouseButtons.Left){Close();return;}anchor=e.Location;};
            MouseMove+=(_,e)=>{if(anchor.HasValue){var p=anchor.Value;area=Rectangle.FromLTRB(Math.Min(p.X,e.X),Math.Min(p.Y,e.Y),Math.Max(p.X,e.X),Math.Max(p.Y,e.Y));Invalidate();}};
            MouseUp+=async (_,e)=>{
                if(area.Width<10||area.Height<10||(long)area.Width*area.Height>34000000){Close();return;}
                var box=RectangleToScreen(area);Hide();
                try{
                    await Task.Delay(130);
                    if(IsDisposed||active!=this)return;
                    using(var original=new Bitmap(box.Width,box.Height)){
                        using(var g=Graphics.FromImage(original))g.CopyFromScreen(box.Location,Point.Empty,box.Size);
                        double scale=Math.Min(1.0,1900.0/Math.Max(box.Width,box.Height));
                        using(var bmp=new Bitmap(original,new Size(Math.Max(1,(int)(box.Width*scale)),Math.Max(1,(int)(box.Height*scale)))))
                        using(var ms=new MemoryStream()){
                            bmp.Save(ms,ImageFormat.Png);
                            if(ms.Length>6200000)throw new Exception("Pick a smaller area.");
                            done.TrySetResult(new {image=Convert.ToBase64String(ms.ToArray())});
                        }
                    }
                }catch(Exception ex){done.TrySetException(ex);}finally{if(!IsDisposed)Close();}
            };
            FormClosed+=(_,e)=>{expiry.Stop();expiry.Dispose();active=null;done.TrySetException(new Exception("Selection cancelled."));};
            expiry.Tick+=(_,e)=>Close();expiry.Start();
        }
        protected override void OnPaint(PaintEventArgs e){
            base.OnPaint(e);
            using(var pen=new Pen(Color.White,5))e.Graphics.DrawRectangle(pen,area);
            using(var f=new Font("Segoe UI",15,FontStyle.Bold))e.Graphics.DrawString("Drag around text    /    Esc to cancel",f,Brushes.White,PointToClient(new Point(Screen.FromPoint(Cursor.Position).WorkingArea.Left+36,Screen.FromPoint(Cursor.Position).WorkingArea.Top+36)));
        }
    }
}
