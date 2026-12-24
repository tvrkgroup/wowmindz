// SPDX-License-Identifier: GPL-3.0-or-later
// This disposable editor is compiled on the hosted Windows test desktop only.
using System;
using System.Windows.Forms;
using System.Threading;
using System.Drawing;
using System.Runtime.InteropServices;
class EditorFixture {
    [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr window);
    [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr window);
    [DllImport("user32.dll")] static extern IntPtr WindowFromPoint(Point xy);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h,out uint pid);
    [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern int GetClassName(IntPtr h,System.Text.StringBuilder name,int max);
    static string Kind(IntPtr window){
        if(window==IntPtr.Zero)return "none";
        var b=new System.Text.StringBuilder(120);
        GetClassName(window,b,120);
        return b.ToString();
    }
    static string diagnosis="";
    static bool ShellOver(Form form){
        var h=GetForegroundWindow();
        if(Kind(h)!="Windows.UI.Core.CoreWindow"||WindowFromPoint(form.PointToScreen(new Point(15,15)))!=h)return false;
        uint pid;
        GetWindowThreadProcessId(h,out pid);
        string process="unknown";
        try{process=System.Diagnostics.Process.GetProcessById((int)pid).ProcessName;}catch(ArgumentException){}
        Console.Error.WriteLine("System window covering the test editor: "+process);
        return true;
    }
    [DllImport("user32.dll")] static extern void mouse_event(uint flags,uint x,uint y,uint data,UIntPtr extra);
    // On hosted Arm desktops, a newly launched GUI sometimes needs an actual click.
    // Limit that to the empty strip of this fixture. Never interact with a different form.
    static bool ActivateFixture(Form view){
        if(!view.Visible||!Environment.UserInteractive)return false;
        var point=view.PointToScreen(new Point(view.ClientSize.Width/2,view.ClientSize.Height-14));
        diagnosis="fg="+Kind(GetForegroundWindow())+" target="+Kind(WindowFromPoint(point))+
            " self="+Kind(view.Handle)+" desktop="+SystemInformation.VirtualScreen+" at="+point;
        if(WindowFromPoint(point)!=view.Handle)return false;
        Cursor.Position=point;
        diagnosis+=" pointer="+Cursor.Position;
        if(Cursor.Position!=point||WindowFromPoint(point)!=view.Handle)return false;
        mouse_event(0x0002,0,0,0,UIntPtr.Zero);
        mouse_event(0x0004,0,0,0,UIntPtr.Zero);
        return true;
    }
    [STAThread] static int Main(){
        if(Environment.GetEnvironmentVariable("GITHUB_ACTIONS")!="true" || Environment.GetEnvironmentVariable("RUNNER_ENVIRONMENT")!="github-hosted")return 2;
        Application.EnableVisualStyles();
        var view=new Form{Text="Synthetic editor",Width=510,Height=250,TopMost=true,StartPosition=FormStartPosition.CenterScreen};
        var editor=new TextBox{Top=32,Left=30,Width=420,Text="Before after",AccessibleName="Search"};
        var second=new TextBox{Top=84,Left=30,Width=420,Text="Second"};
        var secret=new TextBox{Top=134,Left=30,Width=420,UseSystemPasswordChar=true,AccessibleName="Password"};
        view.Controls.AddRange(new Control[]{editor,second,secret});
        Action<string> signal=(command)=>{
            if(command=="exit"){view.Close();return;}
            if(command=="text"){Console.WriteLine("TEXT "+editor.Text);return;}
            if(!view.Visible)view.Show();
            view.BringToFront();
            view.Activate();
            SetForegroundWindow(view.Handle);
            if(command=="first"){editor.Focus();editor.Select(7,0);}
            else if(command=="range"){editor.Focus();editor.Select(7,6);}
            else if(command=="move"){editor.Select(1,0);}
            else if(command=="second"){second.Focus();second.SelectAll();}
            else if(command=="protected"){secret.Focus();}
            // The runner can still be transferring activation from the launching console.
            // Only acknowledge this test's own foreground form once its field is ready.
            var wait=new System.Windows.Forms.Timer{Interval=60};
            int attempts=0;bool clicked=false;
            wait.Tick+=delegate{
                bool foreground=GetForegroundWindow()==view.Handle;
                bool shown=IsWindowVisible(view.Handle);
                bool focus=(command=="second"?second:command=="protected"?secret:editor).Focused;
                if(shown&&foreground&&focus){
                    wait.Stop();wait.Dispose();
                    Console.WriteLine("OK "+command);
                }else if(++attempts>=45){
                    wait.Stop();wait.Dispose();
                    Console.Error.WriteLine("Hosted test desktop "+diagnosis);
                    if(command=="first"&&shown&&!foreground&&focus&&ShellOver(view)){
                        Console.WriteLine("BLOCKED SHELL");
                        return;
                    }
                    Console.WriteLine("NOT READY shown="+shown+" foreground="+foreground+" focused="+focus+
                        " interactive="+Environment.UserInteractive+" clicked="+clicked+" noWindow="+(GetForegroundWindow()==IntPtr.Zero));
                }else if(attempts%5==0){
                    if(!foreground&&command=="first"&&!clicked)clicked=ActivateFixture(view);
                    view.Activate();SetForegroundWindow(view.Handle);
                }
            };
            wait.Start();
        };
        view.Shown+=delegate{
            view.BeginInvoke(new Action(()=>signal("first")));
            var input=new Thread(delegate(){
                try{
                    for(;;){
                        string value=Console.ReadLine()??"exit";
                        view.Invoke(signal,value);
                        if(value=="exit")return;
                    }
                }catch(InvalidOperationException){}
            });
            input.IsBackground=true;input.Start();
        };
        Application.Run(view);return 0;
    }
}
