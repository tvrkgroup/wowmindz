// SPDX-License-Identifier: GPL-3.0-or-later
using System;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Imaging;
using System.Drawing.Drawing2D;
using System.Runtime.InteropServices;
using System.Windows.Forms;

namespace Donna {
    // Optional mouse-only input. Raw Input leaves the original event and its target intact.
    static class Pointer {
        [StructLayout(LayoutKind.Sequential)] struct Device{public ushort page,usage;public uint flags;public IntPtr hwnd;}
        [DllImport("user32",SetLastError=true)]static extern bool RegisterRawInputDevices(Device[] devices,uint count,uint size);
        [DllImport("user32")]static extern uint GetRawInputData(IntPtr raw,uint mode,IntPtr p,ref uint size,uint header);
        static readonly int header=IntPtr.Size==8?24:16;
        static IntPtr box,owner;
        static bool film,on,click,drag,edge,suspended,down,sliding;
        static bool green;
        static long lastFrame,lastTap,lastTrail;
        static readonly Stopwatch clock=Stopwatch.StartNew();
        static Point start;
        static Glow tap,wisp,heart,mark;
        static string lastEdge="";
        internal static void Start(IntPtr h){owner=h;box=Marshal.AllocHGlobal(128);}
        static void Listen(bool enabled){
            if(enabled==on)return;
            var device=new Device{page=1,usage=2,flags=enabled?0x100u:1u,hwnd=enabled?owner:IntPtr.Zero};
            if(!RegisterRawInputDevices(new[]{device},1,(uint)Marshal.SizeOf(typeof(Device))))throw new Exception("Mouse effects could not be attached.");
            on=enabled;
        }
        internal static void Configure(Args a){
            green=a.S("theme")=="doom";click=a.B("click");drag=a.B("drag");edge=a.B("edge");
            Listen((film||click||drag||edge)&&!suspended);
            if(!click){tap?.End();heart?.End();}if(!drag)wisp?.End();
            if(!edge)lastEdge="";
        }
        internal static void Film(bool active){film=active;Listen(!suspended&&(film||click||drag||edge));}
        internal static void Suspend(bool value){film=false;suspended=value;down=false;sliding=false;Listen(!value&&(click||drag||edge));if(value){tap?.End();heart?.End();wisp?.End();mark?.End();}}
        internal static void Stop(){
            if(on)Listen(false);
            foreach(var x in new[]{tap,wisp,heart,mark})x?.Dispose();
            if(box!=IntPtr.Zero)Marshal.FreeHGlobal(box);box=IntPtr.Zero;
        }
        static bool Quiet()=>SystemInformation.HighContrast||!SystemInformation.IsMenuAnimationEnabled||WindowOps.BatterySaver()||SystemInformation.TerminalServerSession;
        internal static void Input(IntPtr raw){
            if(!on||suspended||box==IntPtr.Zero)return;
            uint bytes=128;
            uint got=GetRawInputData(raw,0x10000003,box,ref bytes,(uint)header);
            if(got==uint.MaxValue||got<header+24||Marshal.ReadInt32(box)!=0)return;
            int buttons=Marshal.ReadInt16(box,header+4);
            long now=clock.ElapsedMilliseconds;
            if(film){if((buttons&0x0c15)!=0)Host.Event("endFilm");return;}
            if((buttons&2)!=0){down=false;sliding=false;}
            if(buttons==0&&((!edge&&!down)||now-lastFrame<24))return;
            var p=Cursor.Position;var screen=Screen.FromPoint(p);
            if((buttons&1)!=0){down=drag;sliding=false;start=p;}
            if(WindowOps.Full(p))return;
            if(edge&&now-lastFrame>=24){
                var r=screen.WorkingArea;
                string here=p.Y>=r.Bottom-3&&p.Y<r.Bottom&&Math.Abs(p.X-r.Left-r.Width/2)<r.Width*.32?screen.DeviceName:"";
                if(lastEdge!=here){lastEdge=here;if(here!=""&&!down&&!Shelf.Present(here))Host.Event("edge",new {name=here,x=p.X,y=p.Y});}
            }
            if(click&&(buttons&1)!=0&&now-lastTap>=110&&!Quiet()){
                lastTap=now;
                int px=Math.Min(224,Math.Max(122,screen.Bounds.Height/9));
                (tap??=new Glow()).Run(new Rectangle(p.X-px/2,p.Y-px/2,px,px),green,"tap",green?760:660);
                if(WindowOps.DesktopAt(p))Pulse(screen);
            }
            if(down&&drag&&now-lastTrail>=28){
                lastTrail=now;
                if(!sliding)sliding=Math.Abs(p.X-start.X)+Math.Abs(p.Y-start.Y)>14;
                if(sliding&&!Quiet())(wisp??=new Glow()).Trail(p,green);
            }
            if(now-lastFrame>=24)lastFrame=now;
        }
        static void Pulse(Screen s){
            var b=s.Bounds;bool wide=b.Width>=b.Height*2;
            double d=Math.Max(b.Height,b.Width/(wide?3440.0/1440:2))*(wide?.297:.275);
            int size=Math.Min(1100,(int)Math.Round(d*1.16));
            (heart??=new Glow()).Run(new Rectangle(b.Left+(b.Width-size)/2,b.Top+(b.Height-size)/2,size,size),green,"heart",740);
        }
        internal static void Signal(Args a){
            if(suspended||Quiet())return;
            var p=Cursor.Position;var screen=Screen.FromPoint(p);
            if(a.S("kind")=="mark"){
                int x=a.I("x"),y=a.I("y"),w=Math.Max(15,Math.Min(1750,a.I("w"))),h=Math.Max(15,Math.Min(940,a.I("h")));
                var b=new Rectangle(x-9,y-9,w+18,h+18);
                if(Screen.FromRectangle(b).Bounds.IntersectsWith(b))(mark??=new Glow()).Run(b,green,"mark",2600);
                return;
            }
            if(WindowOps.Full(p))return;
            if(a.S("kind")=="pulse")Pulse(screen);
            else (tap??=new Glow()).Run(new Rectangle(p.X-96,p.Y-96,192,192),green,a.S("kind")=="remove"?"remove":"tap",790);
        }
    }
    // Small independent premultiplied surfaces. No desktop capture and no timer at rest.
    sealed class Glow:Form {
        [StructLayout(LayoutKind.Sequential,Pack=1)]struct Blend {public byte op,flags,alpha,format;}
        [DllImport("user32")]static extern bool UpdateLayeredWindow(IntPtr window,IntPtr dest,ref Point p,ref Size size,IntPtr source,ref Point origin,int key,ref Blend blend,uint flags);
        [DllImport("gdi32")]static extern IntPtr CreateCompatibleDC(IntPtr source);
        [DllImport("gdi32")]static extern bool DeleteDC(IntPtr h);
        [DllImport("gdi32")]static extern bool DeleteObject(IntPtr h);
        [DllImport("gdi32")]static extern IntPtr SelectObject(IntPtr dc,IntPtr bitmap);
        [DllImport("user32")]static extern bool ShowWindow(IntPtr hwnd, int n);
        readonly Timer timer=new Timer{Interval=24};
        readonly Stopwatch clock=new Stopwatch();
        Rectangle area;bool green;string kind;int length;
        readonly Point[] tail=new Point[9];int count;
        protected override bool ShowWithoutActivation=>true;
        protected override CreateParams CreateParams {
            get{var c=base.CreateParams;c.ExStyle|=0x080800A8;c.Style=unchecked((int)0x80000000);return c;}
        }
        internal Glow(){
            ShowInTaskbar=false;TopMost=true;FormBorderStyle=FormBorderStyle.None;AutoScaleMode=AutoScaleMode.None;
            timer.Tick+=(_,__)=>Frame();
        }
        internal void Run(Rectangle box,bool jade,string action,int ms){
            area=box;green=jade;kind=action;length=ms;clock.Restart();Frame();ShowWindow(Handle,4);timer.Start();
        }
        internal void Trail(Point p,bool jade){
            int size=250;
            if(clock.ElapsedMilliseconds>160)count=0;
            for(int i=Math.Min(count,tail.Length-1);i>0;i--)tail[i]=tail[i-1];
            tail[0]=p;count=Math.Min(count+1,tail.Length);
            area=new Rectangle(p.X-size/2,p.Y-size/2,size,size);green=jade;kind="drag";length=270;clock.Restart();
            if(!timer.Enabled){Frame();ShowWindow(Handle,4);timer.Start();}
        }
        internal void End(){timer.Stop();clock.Stop();if(IsHandleCreated)ShowWindow(Handle,0);}
        protected override void Dispose(bool disposing){if(disposing){timer.Stop();timer.Dispose();}base.Dispose(disposing);}
        static Color Tint(Color c,double opacity)=>Color.FromArgb(Math.Max(0,Math.Min(255,(int)(255*opacity))),c);
        static void Mist(Graphics g,Color colour,float x,float y,float r,double alpha){
            if(alpha<.01||r<.25f)return;
            using(var path=new GraphicsPath()){
                path.AddEllipse(x-r,y-r,r*2,r*2);
                using(var b=new PathGradientBrush(path){CenterColor=Tint(colour,alpha),SurroundColors=new[]{Tint(colour,0)}})g.FillPath(b,path);
            }
        }
        void PaintAt(Graphics g,float t){
            int w=area.Width,h=area.Height;float a=w/2f,b=h/2f;
            float fade=(float)Math.Pow(1-t,1.45);
            var light=green?Color.FromArgb(57,255,161):Color.FromArgb(125,226,255);
            var body=green?Color.FromArgb(11,148,81):Color.FromArgb(255,133,55);
            g.SmoothingMode=SmoothingMode.AntiAlias;
            if(kind=="mark"){
                using(var p=new Pen(Tint(light,Math.Min(1,fade*6)),3.5f))g.DrawRectangle(p,5,5,w-10,h-10);
            }else if(kind=="drag"){
                for(int i=1;i<count;i++){
                    var x=tail[i].X-area.Left;var y=tail[i].Y-area.Top;
                    float gain=(1-i/10f)*fade;
                    if(green)Mist(g,light,x,(float)(y-12*t),11+.65f*i,gain*.54);
                    using(var p=new Pen(Tint(light,gain*.89),Math.Max(.5f,gain*3f)))
                        g.DrawLine(p,x,y,tail[i-1].X-area.Left,tail[i-1].Y-area.Top);
                }
            }else if(kind=="heart"){
                float d=w/1.16f;float pulse=(float)Math.Sin(Math.PI*Math.Pow(t,.64));
                if(green){
                    foreach(var sign in new[]{-1,1}){
                        PointF Eye(float x,float y)=>new PointF(a+sign*(50-x)*.00699f*d,b+(y-50)*.00699f*d);
                        Mist(g,light,a+sign*d*.118f,b-d*.017f,.137f*d,pulse*.77);
                        using(var brush=new SolidBrush(Tint(Color.White,pulse*.92)))g.FillPolygon(brush,new[]{Eye(24,42),Eye(43,47),Eye(43,51),Eye(30,49)});
                    }
                }else{
                    Mist(g,light,a,b,d*.34f,pulse*.85);
                    for(int i=0;i<10;i++)using(var p=new Pen(Tint(Color.White,pulse*.7),d*.039f))
                        g.DrawArc(p,a-.26f*d,b-.26f*d,d*.52f,d*.52f,i*36-10,20);
                }
            }else if(green){
                for(int i=0;i<15;i++){
                    double angle=i*2.3999+Math.Sin(i*.45)*t*2;
                    float r=(float)(w*(.028+t*(.12+(i%5)*.042)));
                    float x=a+(float)Math.Cos(angle)*r,y=b+(float)Math.Sin(angle)*r-h*.18f*t;
                    Mist(g,i%3==0?light:body,x,y,w*(.068f+.134f*t),fade*.53);
                }
            }else{
                Mist(g,light,a,b,w*.19f,fade*.52);
                for(int i=0;i<3;i++){
                    float q=t-.115f*i;if(q<0)continue;
                    float r=w*(.043f+.39f*(1-(1-q)*(1-q)));
                    using(var p=new Pen(Tint(i==1?body:light,fade*.87),Math.Max(.65f,3.5f*fade)))g.DrawEllipse(p,a-r,b-r,2*r,2*r);
                    for(int j=0;j<4;j++)using(var p=new Pen(Tint(Color.White,fade*.82),1.3f))
                        g.DrawArc(p,a-r,b-r,2*r,2*r,90*j+175*q,13);
                }
                if(kind=="remove")for(int i=0;i<17;i++)Mist(g,i%2==0?light:body,a+(float)Math.Sin(i*2.4)*w*t*.44f,b+(float)Math.Cos(i*2.4)*w*t*.44f,3.5f,fade);
            }
        }
        void Frame(){
            float t=clock.ElapsedMilliseconds/(float)length;
            if(t>=1){End();return;}
            using(var bmp=new Bitmap(area.Width,area.Height,PixelFormat.Format32bppPArgb)){
                using(var g=Graphics.FromImage(bmp))PaintAt(g,Math.Max(t,.005f));
                var dc=CreateCompatibleDC(IntPtr.Zero);var image=bmp.GetHbitmap(Color.FromArgb(0));var old=SelectObject(dc,image);
                try{
                    var p=area.Location;var z=Point.Empty;var size=area.Size;var blend=new Blend{alpha=255,format=1};
                    UpdateLayeredWindow(Handle,IntPtr.Zero,ref p,ref size,dc,ref z,0,ref blend,2);
                }finally{SelectObject(dc,old);DeleteObject(image);DeleteDC(dc);}
            }
        }
    }
}
