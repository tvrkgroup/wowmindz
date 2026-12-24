// SPDX-License-Identifier: GPL-3.0-or-later
// Child of Donna Desk. Standard pipes only, no server, shell or arbitrary command interface.
using System;
using System.Collections;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Win32;

[assembly: AssemblyTitle("Donna Desk Windows companion")]
[assembly: AssemblyVersion("5.8.0.5")]
[assembly: AssemblyProduct("Donna Desk")]
namespace Donna {
    using Map=Dictionary<string,object>;
    sealed class Args {
        readonly Map data;
        public Args(object obj) { data=obj as Map ?? new Map(); }
        public string S(string key, string fallback="") => data.TryGetValue(key,out var v) && v is string s?s:fallback;
        public bool B(string key) => data.TryGetValue(key,out var v) && v is bool b && b;
        public int I(string key, int def=0) => data.TryGetValue(key,out var v) && int.TryParse(Convert.ToString(v),out var n)?n:def;
        public string[] List(string key) => data.TryGetValue(key,out var v) && v is object[] a ? a.OfType<string>().ToArray(): Array.Empty<string>();
        public string One(string key, params string[] choices) {string s=S(key); if(!choices.Contains(s))throw new ArgumentException("Unknown option.");return s;}
    }

    sealed class Host:Form {
        static readonly object writer=new object();
        static readonly JavaScriptSerializer codec=new JavaScriptSerializer { MaxJsonLength=12*1024*1024,RecursionLimit=18 };
        static StreamWriter output;
        internal static Host current;
        internal static void Send(object msg) {
            try {lock(writer){output.WriteLine(codec.Serialize(msg));}}
            catch(IOException){Application.Exit();}
        }
        internal static void Event(string name,object data=null) => Send(new {topic=name,data});
        [DllImport("user32")] static extern bool AddClipboardFormatListener(IntPtr h);
        [DllImport("user32")] static extern bool RemoveClipboardFormatListener(IntPtr h);
        [DllImport("kernel32")] static extern uint SetThreadExecutionState(uint state);
        [DllImport("user32")] static extern bool GetLastInputInfo(ref InputInfo info);
        [StructLayout(LayoutKind.Sequential)] struct InputInfo { public uint size,time; }
        internal static uint LastInput() {var v=new InputInfo{size=8}; GetLastInputInfo(ref v);return v.time;}
        bool clip;
        readonly VoiceKeys voiceKeys=new VoiceKeys();
        long awakeUntil;
        readonly System.Windows.Forms.Timer awakeTimer=new System.Windows.Forms.Timer{Interval=3000};
        public void Wake(int minutes,bool display) {
            awakeUntil=minutes<1?0:DateTimeOffset.UtcNow.ToUnixTimeMilliseconds()+Math.Min(24*60,minutes)*60000L;
            if(SetThreadExecutionState(0x80000000u|(awakeUntil==0?0u:display?3u:1u))==0){awakeUntil=0;throw new InvalidOperationException("Windows declined the keep awake request.");}
            awakeTimer.Enabled=awakeUntil!=0;
        }
        public Host() {
            ShowInTaskbar=false; FormBorderStyle=FormBorderStyle.None; Opacity=0; StartPosition=FormStartPosition.Manual;
            Bounds=new Rectangle(-30000,-30000,1,1); var h=Handle;
            awakeTimer.Tick+=(_,__)=>{if(DateTimeOffset.UtcNow.ToUnixTimeMilliseconds()>=awakeUntil){Wake(0,false);Event("awake",0);}};
            SystemEvents.SessionSwitch+=Session;
            SystemEvents.PowerModeChanged+=Power;
            SystemEvents.DisplaySettingsChanged+=DisplayChanged;
            WindowOps.Start(); Pointer.Start(h);
        }
        void DisplayChanged(object sender,EventArgs e){
            if(!IsDisposed&&IsHandleCreated)BeginInvoke((Action)(()=>{Shade.Clear();Event("screenChange");}));
        }
        bool sessionLocked,asleep;
        void SuspendTools(bool power,bool on){
            if(power)asleep=on;else sessionLocked=on;
            bool stopped=asleep||sessionLocked;
            if(stopped){Speech.Stop();Shade.Clear();voiceKeys.Enable(false);}
            Shelf.Suspend(stopped);Pointer.Suspend(stopped);
            Event(power?(on?"suspend":"resume"):(on?"lock":"unlock"));
        }
        void Session(object sender,SessionSwitchEventArgs e){
            if(e.Reason==SessionSwitchReason.SessionLock||e.Reason==SessionSwitchReason.SessionLogoff)BeginInvoke((Action)(()=>SuspendTools(false,true)));
            else if(e.Reason==SessionSwitchReason.SessionUnlock)BeginInvoke((Action)(()=>SuspendTools(false,false)));
        }
        void Power(object sender,PowerModeChangedEventArgs e){
            if(e.Mode==PowerModes.Suspend)BeginInvoke((Action)(()=>SuspendTools(true,true)));
            if(e.Mode==PowerModes.Resume)BeginInvoke((Action)(()=>SuspendTools(true,false)));
        }
        protected override void WndProc(ref Message m){
            if(m.Msg==0x031D && clip)Event("clipboard",WindowOps.ForegroundName());
            if(m.Msg==0x00FF)Pointer.Input(m.LParam);
            base.WndProc(ref m);
        }
        async Task<object> Dispatch(string kind,Args a){
            switch(kind){
            case "moveNoReplace":{
                string source=a.S("from"),dest=a.S("to");
                if(!Path.IsPathRooted(source)||!Path.IsPathRooted(dest)||source.StartsWith(@"\\")||dest.StartsWith(@"\\"))throw new ArgumentException("Select two local paths.");
                if(!MoveFile(source,dest))throw new System.ComponentModel.Win32Exception(Marshal.GetLastWin32Error());
                return true;
            }
            case "hello": WindowOps.Parent(a.I("parent"));return new {version="5.8.0.5",arch=Environment.Is64BitProcess?"64":"32",system=Environment.OSVersion.VersionString,monitors=WindowOps.Monitors(),known=WindowOps.Known(),supportsSpeech=Speech.Available(),avx2=WindowOps.HasAvx2(),awakeUntil};
            case "monitors":return WindowOps.Monitors();
            case "footprint":using(var process=Process.GetCurrentProcess())return process.WorkingSet64;
            case "motion":return new {reduce=!SystemInformation.IsMenuAnimationEnabled||SystemInformation.HighContrast||SystemInformation.TerminalServerSession,saver=WindowOps.BatterySaver(),fullscreen=WindowOps.FullScreens(),idle=LastInput()};
            case "events":
                if(clip!=a.B("clip")){
                    if(a.B("clip")&&!AddClipboardFormatListener(Handle))throw new Exception("Clipboard history could not start.");
                    if(clip)RemoveClipboardFormatListener(Handle);
                    clip=a.B("clip");
                }
                Pointer.Configure(a);
                return true;
            case "appearance":return Appearance.Status();
            case "personalise":return await Task.Run(()=>Appearance.Personalise(a));
            case "wallpaper":return await Task.Run(()=>Appearance.Apply(a));
            case "restoreWallpaper":return await Task.Run(()=>Appearance.Restore());
            case "taskbar":return Appearance.Taskbar(a.B("on"));
            case "integrate":return Appearance.Folders(a.B("on"));
            case "listWindows":return WindowOps.List();
            case "voiceKeys":return voiceKeys.Enable(!sessionLocked&&!asleep&&a.B("on"));
            case "editor":return await Task.Run(()=>WindowOps.CaptureEditor());
            case "editorClear":WindowOps.ClearEditor();VoiceRegion.Cancel();return true;
            case "insert":return await Task.Run(()=>WindowOps.Insert(a));
            case "selection":return await Task.Run(()=>WindowOps.Selection(a));
            case "voiceLocate":return await Task.Run(()=>WindowOps.VoiceLocate(a));
            case "voiceRegion":return await VoiceRegion.SelectArea();
            case "window":return WindowOps.Manage(a);
            case "undo":return WindowOps.Undo();
            case "stack":return WindowOps.Layout(a);
            case "navigate":return await Task.Run(()=>WindowOps.Navigate(a));
            case "read":return await Task.Run(()=>WindowOps.Read(a));
            case "apps":return await WindowOps.Apps();
            case "launch":return WindowOps.Activate(a);
            case "openSettings":return WindowOps.Settings(a);
            case "installed":return await Task.Run(()=>WindowOps.Installed());
            case "awake":Wake(a.I("minutes"),a.B("display"));return awakeUntil;
            case "battery":return WindowOps.Battery();
            case "metrics":return await Task.Run(()=>WindowOps.Metrics());
            case "processes":return await Task.Run(()=>WindowOps.Processes());
            case "ports":return await Task.Run(()=>WindowOps.Ports());
            case "mute":case "volume":case "audio":return Mixer.Execute(kind,a);
            case "media":case "transport":return await Media.Handle(kind,a);
            case "voiceStart":Speech.Listen(a.B("dictation"));return true;
            case "voiceStop":Speech.Stop();return true;
            case "speak":Speech.Say(a.S("text"));return true;
            case "shelf":return Shelf.Configure(a);
            case "shelfTime":Shelf.SetTimer(a);return true;
            case "film":Shelf.HideForFilm(a.B("active"));Pointer.Film(a.B("active"));return true;
            case "signal":Pointer.Signal(a);return true;
            case "shade":return Shade.Change(a);
            case "brightness":return await Task.Run(()=>WindowOps.Brightness(a));
            case "shutdown":BeginInvoke((Action)Application.ExitThread);return true;
            default:throw new ArgumentException("Unknown Windows action.");
            }
        }
        [DllImport("kernel32", CharSet=CharSet.Unicode,SetLastError=true)] static extern bool MoveFile(string from,string to);
        static int jobs;
        async void Serve(string line){
            int id=0;
            try{
                object msg;lock(writer){msg=codec.DeserializeObject(line);}
                if(!(msg is Map data))return;
                var req=new Args(data);id=req.I("id");
                if(id<1 || !data.TryGetValue("args",out object args))throw new Exception("Invalid desktop request.");
                var result=await Dispatch(req.S("action"),new Args(args));
                Send(new {id,data=result});
            }catch(Exception e){Send(new {id,error=e.GetBaseException().Message});}
            finally{Interlocked.Decrement(ref jobs);}
        }
        void Loop(){
            try{
                using(var input=new StreamReader(Console.OpenStandardInput(),new UTF8Encoding(false))){
                    while(true){
                        string line=input.ReadLine();
                        if(line==null)break;
                        if(line.Length>160000)continue;
                        while(Volatile.Read(ref jobs)>48)Thread.Sleep(20);
                        Interlocked.Increment(ref jobs);
                        BeginInvoke((Action)(()=>Serve(line)));
                    }
                }
            }catch(IOException){}catch(InvalidOperationException){}
            try{BeginInvoke((Action)Application.ExitThread);}catch(InvalidOperationException){}
        }
        [STAThread] static int Main(string[] args){
            if(args.Length==1 && args[0]=="--restore-settings"){
                int fail=0;
                try{Appearance.Restore();}catch{fail|=1;}
                try{Appearance.Taskbar(false);}catch{fail|=2;}
                try{Appearance.Folders(false);}catch{fail|=4;}
                if(fail==0)try{if(Appearance.OwnStartLink())return 8;}catch{}
                return fail;
            }
            if(args.Length!=1 || args[0]!="--desk-child") return 2;
            output=new StreamWriter(Console.OpenStandardOutput(),new UTF8Encoding(false)){AutoFlush=true};
            try{
                Application.SetUnhandledExceptionMode(UnhandledExceptionMode.CatchException);
                Application.ThreadException+=(_,e)=>Event("error",e.Exception.Message);
                Application.EnableVisualStyles();Application.SetCompatibleTextRenderingDefault(false);
                using(var host=new Host()){
                    current=host;
                    var thread=new Thread(host.Loop){IsBackground=true,Name="Donna local pipe"};
                    thread.Start();
                    Application.Run();
                    if(host.clip)RemoveClipboardFormatListener(host.Handle);
                    SetThreadExecutionState(0x80000000u);
                    SystemEvents.SessionSwitch-=host.Session;
                    SystemEvents.PowerModeChanged-=host.Power;
                    SystemEvents.DisplaySettingsChanged-=host.DisplayChanged;
                    Shade.Clear();Pointer.Stop();Speech.Stop();WindowOps.Stop();
                }
                return 0;
            }catch(Exception error){Event("error",error.Message);return 1;}
        }
    }
}
