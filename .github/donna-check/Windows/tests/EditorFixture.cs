// SPDX-License-Identifier: GPL-3.0-or-later
// This disposable editor is compiled on the hosted Windows test desktop only.
using System;
using System.Windows.Forms;
using System.Threading;
using System.Runtime.InteropServices;
class EditorFixture {
    [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr window);
    [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr window);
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
            int attempts=0;
            wait.Tick+=delegate{
                bool foreground=GetForegroundWindow()==view.Handle;
                bool shown=IsWindowVisible(view.Handle);
                bool focus=(command=="second"?second:command=="protected"?secret:editor).Focused;
                if(shown&&foreground&&focus){
                    wait.Stop();wait.Dispose();
                    Console.WriteLine("OK "+command);
                }else if(++attempts>=45){
                    wait.Stop();wait.Dispose();
                    Console.WriteLine("NOT READY shown="+shown+" foreground="+foreground+" focused="+focus);
                }else if(attempts%5==0){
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
