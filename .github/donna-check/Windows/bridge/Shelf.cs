// SPDX-License-Identifier: GPL-3.0-or-later
// The desktop launcher owns its own windows. Explorer windows, icons and folders stay untouched.
using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Text;
using System.IO;
using System.Collections.Generic;
using System.Linq;
using System.Runtime.InteropServices;
using System.Windows.Forms;

namespace Donna {
    static partial class WindowOps {
        // Called on foreground, move-end and display events. No idle desktop polling.
        internal static bool Uncovered(Rectangle box){
            bool clear=true;
            EnumWindows((h,l)=>{
                if(IsIconic(h)||!IsWindowVisible(h)||Pid(h)==GetCurrentProcessId())return true;
                if(!GetWindowRect(h,out Rect rect)||!rect.Box.IntersectsWith(box)||noWindows.Contains(Class(h)))return true;
                if(DwmGetWindowAttribute(h,14,out int hidden,4)==0&&hidden!=0)return true;
                if((GetWindowLong(h,-20)&0x80)!=0)return true;
                if(Title(h).Length==0&&Pid(h)!=parentPid)return true;
                clear=false;return false;
            },IntPtr.Zero);
            return clear;
        }
    }
    sealed class Shelf:Form {
        sealed class ActionItem{
            public string id,name;
            public Bitmap icon;
        }
        static readonly List<Shelf> bars=new List<Shelf>();
        static readonly List<ActionItem> row=new List<ActionItem>();
        static bool green,hiddenByFilm,suspended;
        static string layout="";
        static long timerEnd;
        static int remain;
        static bool clock;
        readonly ToolTip hint=new ToolTip(){InitialDelay=200,ReshowDelay=130,AutoPopDelay=4000,ShowAlways=true};
        readonly Timer update=new Timer{Interval=1000};
        readonly List<ActionItem> items=new List<ActionItem>();
        readonly float scale;
        readonly int pad,step,clockSize;
        readonly string display;
        readonly Rectangle area;
        readonly bool side;
        int hovering=-1;
        bool showing;
        internal static bool Present(string name)=>bars.Any(b=>b.showing&&!b.side&&b.display==name);
        internal static void HideForFilm(bool value){hiddenByFilm=value;Check();}
        internal static void Suspend(bool value){suspended=value;Check();}
        internal static void Check(){
            foreach(var b in bars){var r=b.area;b.Visibility(!hiddenByFilm&&!suspended&&!WindowOps.Full(r.Location)&&WindowOps.Uncovered(r));}
        }
        internal static void Stop(){
            foreach(var b in bars){b.Visibility(false);b.Dispose();}
            bars.Clear();
            foreach(var item in row)item.icon?.Dispose();
            row.Clear();layout="";
        }
        internal static bool Configure(Args a){
            if(!a.B("on")){Stop();return true;}
            var theme=a.One("theme","iron","doom");
            string[] icons=a.List("icons"),ids=a.List("ids"),titles=a.List("titles");
            if(icons.Length!=titles.Length||ids.Length!=titles.Length||ids.Length==0||ids.Length>24)throw new Exception("Check desktop shelf items.");
            timerEnd=long.TryParse(a.S("end"),out var end)?end:0;remain=a.I("remain");
            var screens=Screen.AllScreens;
            string key=theme+":"+a.B("clock")+":"+string.Join("|",ids)+":"+string.Join("|",icons)+":"+string.Join(";",screens.Select(s=>s.DeviceName+s.WorkingArea.ToString()));
            if(layout==key){
                foreach(var item in bars){item.TickState();item.Invalidate();}
                Check();return true;
            }
            Stop();green=theme=="doom";clock=a.B("clock");
            try{
                string root=Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"shelf");
                using(var atlas=new Bitmap(Path.Combine(root,theme+".png"))){
                    var index=File.ReadAllLines(Path.Combine(root,"atlas.txt"));
                    int j=0;
                    foreach(string icon in icons){
                        int n=Array.IndexOf(index,icon);
                        if(n<0)n=Array.IndexOf(index,"library");
                        var bmp=atlas.Clone(new Rectangle((n%12)*96,(n/12)*96,96,96),System.Drawing.Imaging.PixelFormat.Format32bppPArgb);
                        row.Add(new ActionItem{id=ids[j],name=titles[j],icon=bmp});j++;
                    }
                }
                foreach(var display in screens){
                    if(display.WorkingArea.Width<480||display.WorkingArea.Height<380)continue;
                    bars.Add(new Shelf(display,false));
                    if(ids.Any(id=>id.StartsWith("folder:")))bars.Add(new Shelf(display,true));
                }
                layout=key;Check();
            }catch{Stop();throw;}
            return true;
        }
        internal static void SetTimer(Args a){
            timerEnd=long.TryParse(a.S("end"),out var end)?end:0;remain=a.I("remain");
            foreach(var bar in bars){bar.TickState();bar.Invalidate();}
        }
        protected override bool ShowWithoutActivation=>true;
        protected override CreateParams CreateParams{
            get{var cp=base.CreateParams;cp.ExStyle|=0x08000080;return cp;}
        }
        static GraphicsPath Shape(Rectangle b,int radius){
            var p=new GraphicsPath();int d=radius*2;
            p.AddArc(b.X,b.Y,d,d,180,90);p.AddArc(b.Right-d,b.Y,d,d,270,90);
            p.AddArc(b.Right-d,b.Bottom-d,d,d,0,90);p.AddArc(b.Left,b.Bottom-d,d,d,90,90);
            p.CloseFigure();return p;
        }
        int S(float v)=>(int)Math.Round(v*scale);
        Shelf(Screen target,bool vertical){
            side=vertical;display=target.DeviceName;
            ShowInTaskbar=false;FormBorderStyle=FormBorderStyle.None;AutoScaleMode=AutoScaleMode.None;
            StartPosition=FormStartPosition.Manual;TopMost=false;DoubleBuffered=true;
            BackColor=green?Color.FromArgb(16,27,24):Color.FromArgb(29,21,21);
            var r=target.WorkingArea;
            float factor=WindowOps.DpiAt(new Point(r.Left+8,r.Top+8))/96f;
            scale=Math.Max(.88f,Math.Min(2.5f,factor));
            pad=S(9);
            items.AddRange(row.Where(x=>x.id.StartsWith("folder:")==side));
            clockSize=!side&&clock&&r.Width>S(720)?S(95):0;
            step=Math.Max(18,Math.Min(S(60),((side?r.Height:r.Width)-2*pad-clockSize-S(54))/Math.Max(1,items.Count)));
            int w=side?step+pad*2:step*items.Count+2*pad+clockSize;
            int h=side?step*items.Count+pad*2:step+pad*2;
            area=side?new Rectangle(r.Right-w-S(18),r.Top+(r.Height-h)/2,w,h):new Rectangle(r.Left+(r.Width-w)/2,r.Bottom-h-S(13),w,h);
            Bounds=area;
            using(var p=Shape(new Rectangle(0,0,w,h),Math.Min(S(25),Math.Min(h,w)/2)))Region=new Region(p);
            update.Tick+=(_,__)=>{if(timerEnd<=DateTimeOffset.UtcNow.ToUnixTimeMilliseconds())update.Stop();Invalidate();};
            MouseLeave+=(_,__)=>{hovering=-1;Invalidate();};
            MouseMove+=(_,e)=>{
               int next=Index(e.Location);if(hovering==next)return;
               hovering=next;hint.SetToolTip(this,next<0?"":next<items.Count?items[next].name:"Open focus timer");
               Cursor=next<0?Cursors.Default:Cursors.Hand;Invalidate();
            };
            MouseUp+=(_,e)=>{
               if(!showing||hiddenByFilm||suspended||e.Button!=MouseButtons.Left)return;
               int n=Index(e.Location);
               if(n>=0)Host.Event("shelfPick",new{id=n<items.Count?items[n].id:"desk:clock",display});
            };
            // Create the HWND on the helper's UI thread, without requesting foreground activation.
            var hwnd=Handle;
        }
        void TickState(){update.Enabled=showing&&clockSize>0&&timerEnd>DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();}
        void Visibility(bool visible){
            if(showing==visible)return;
            showing=visible;TickState();
            if(visible){Bounds=area;Show();Invalidate();}
            else{Hide();hovering=-1;}
        }
        int Index(Point point){
            int v=(side?point.Y:point.X)-pad;
            if(v<0)return -1;
            int pos=v/step;
            if(pos<items.Count)return pos;
            return v<items.Count*step+clockSize?items.Count:-1;
        }
        protected override void OnPaint(PaintEventArgs e){
            var g=e.Graphics;g.SmoothingMode=SmoothingMode.AntiAlias;
            g.InterpolationMode=InterpolationMode.HighQualityBicubic;
            g.TextRenderingHint=TextRenderingHint.ClearTypeGridFit;
            var tint=green?Color.FromArgb(139,242,188):Color.FromArgb(255,185,156);
            using(var shape=Shape(new Rectangle(1,1,Width-2,Height-2),Math.Min(S(24),Math.Min(Width,Height)/2-1)))
            using(var outline=new Pen(Color.FromArgb(55,tint),Math.Max(1,S(.9f))))g.DrawPath(outline,shape);
            for(int n=0;n<items.Count;n++){
                int dim=(int)(step*(n==hovering ? .96 : .86));
                int x=pad+(side?0:n*step)+(step-dim)/2,y=pad+(side?n*step:0)+(step-dim)/2;
                g.DrawImage(items[n].icon,new Rectangle(x,y,dim,dim));
            }
            if(clockSize>0){
                int x=Width-pad-clockSize;
                double sec=Math.Ceiling(Math.Max(0.0,timerEnd>0?timerEnd-DateTimeOffset.UtcNow.ToUnixTimeMilliseconds():remain)/1000);
                using(var pen=new Pen(Color.FromArgb(44,tint)))g.DrawLine(pen,x,pad+S(10),x,Height-pad-S(10));
                using(var type=new Font("Segoe UI",S(18),FontStyle.Bold,GraphicsUnit.Pixel))
                using(var fill=new SolidBrush(hovering==items.Count?Color.White:tint))
                using(var format=new StringFormat{Alignment=StringAlignment.Center,LineAlignment=StringAlignment.Center})
                   g.DrawString(String.Format("{0:00}:{1:00}",(int)sec/60,(int)sec%60),type,fill,new Rectangle(x,0,clockSize,Height),format);
            }
        }
        protected override void Dispose(bool disposing){if(disposing){hint.Dispose();update.Dispose();}base.Dispose(disposing);}
    }
}

