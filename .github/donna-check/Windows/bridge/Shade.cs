// SPDX-License-Identifier: GPL-3.0-or-later
// Temporary independent screen dimming, no driver or monitor commands.
using System;
using System.Drawing;
using System.Windows.Forms;
using System.Collections.Generic;
using System.Linq;
namespace Donna {
    sealed class Shade:Form {
        static readonly Dictionary<string,Shade> all=new Dictionary<string,Shade>(StringComparer.OrdinalIgnoreCase);
        int level;
        protected override bool ShowWithoutActivation=>true;
        protected override CreateParams CreateParams{
            get {var cp=base.CreateParams;cp.ExStyle|=0x08000000|0x80000|0x80|0x20;return cp;}
        }
        protected override void WndProc(ref Message m){
            if(m.Msg==0x0084){m.Result=new IntPtr(-1);return;}
            if(m.Msg==0x0021){m.Result=new IntPtr(3);return;}
            base.WndProc(ref m);
        }
        Shade(Screen screen){
            StartPosition=FormStartPosition.Manual;AutoScaleMode=AutoScaleMode.None;
            FormBorderStyle=FormBorderStyle.None;ShowInTaskbar=false;TopMost=true;
            BackColor=Color.Black;Bounds=screen.Bounds;
        }
        internal static void Clear(){
            foreach(var item in all.Values.ToArray())item.Dispose();
            all.Clear();
        }
        internal static object Change(Args a){
            string op=a.One("op","set","read","clear");
            if(op=="clear")Clear();
            else if(op=="set"){
                var id=a.S("name");
                var display=Screen.AllScreens.FirstOrDefault(x=>x.DeviceName==id);
                if(display==null)throw new Exception("The display changed. Refresh the controls.");
                int amount=Math.Min(55,Math.Max(0,a.I("value")));
                all.TryGetValue(id,out var panel);
                if(amount==0){
                    if(panel!=null)panel.Dispose();
                    all.Remove(id);
                }else{
                    if(panel==null)all[id]=panel=new Shade(display);
                    panel.level=amount;panel.Opacity=amount*.01;
                    if(!panel.Visible)panel.Show();
                    panel.Bounds=display.Bounds;
                }
            }
            return all.Select(x=>new{name=x.Key,value=x.Value.level}).ToArray();
        }
    }
}

