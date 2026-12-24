// SPDX-License-Identifier: GPL-3.0-or-later
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Runtime.Serialization;
using System.Runtime.Serialization.Json;
using Microsoft.Win32;

namespace Donna {
    static class Appearance {
        [ComImport,Guid("B92B56A9-8B55-4E14-9A89-0199BBB6F93B"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
        interface IDesktopWallpaper{
            void SetWallpaper([MarshalAs(UnmanagedType.LPWStr)]string monitor,[MarshalAs(UnmanagedType.LPWStr)]string path);
            [return:MarshalAs(UnmanagedType.LPWStr)]string GetWallpaper([MarshalAs(UnmanagedType.LPWStr)]string monitor);
            [return:MarshalAs(UnmanagedType.LPWStr)]string GetMonitorDevicePathAt(uint index);
            uint GetMonitorDevicePathCount();
            void GetMonitorRect([MarshalAs(UnmanagedType.LPWStr)]string monitor,out WindowOps.Rect rect);
            void SetBackgroundColor(uint color);
            uint GetBackgroundColor();
            void SetPosition(int position);
            int GetPosition();
            void SetSlideshow(IntPtr items);
            IntPtr GetSlideshow();
            void SetSlideshowOptions(int options,uint tick);
            void GetSlideshowOptions(out int options,out uint tick);
            void AdvanceSlideshow([MarshalAs(UnmanagedType.LPWStr)]string monitor,int direction);
            int GetStatus();
            void Enable([MarshalAs(UnmanagedType.Bool)]bool enable);
        }
        static IDesktopWallpaper Desk()=>(IDesktopWallpaper)Activator.CreateInstance(Type.GetTypeFromCLSID(new Guid("C2CF3110-460E-4FC1-B9D0-8A1C0C9CC4BD")));
        [DataContract] sealed class Slot{
            [DataMember]public string id;
            [DataMember]public string original;
            [DataMember]public string ours;
            [DataMember]public string copy;
            [DataMember]public string digest;
        }
        [DataContract] sealed class History{
            [DataMember]public int fit=-1;
            [DataMember]public List<Slot> screens=new List<Slot>();
            [DataMember]public int bar=-1;
            [DataMember]public string menu="";
            [DataMember]public string plate="";
        }
        static readonly object gate=new object();
        static readonly string root=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Donna Desk","Recovery");
        static readonly string db=Path.Combine(root,"desktop.json");
        const string menuPath=@"Software\Classes\Directory\shell\DonnaDeskFiles";
        static bool Equal(string a,string b)=>String.Equals(a,b,StringComparison.OrdinalIgnoreCase);
        static History Load(){
            if(!File.Exists(db))return new History();
            using(var s=File.OpenRead(db))return (History)new DataContractJsonSerializer(typeof(History)).ReadObject(s);
        }
        static void Save(History h){
            Directory.CreateDirectory(root);
            string temp=Path.Combine(root,Guid.NewGuid().ToString("N")+".tmp");
            using(var f=new FileStream(temp,FileMode.CreateNew,FileAccess.Write,FileShare.None)){
                new DataContractJsonSerializer(typeof(History)).WriteObject(f,h);f.Flush(true);
            }
            if(File.Exists(db))File.Replace(temp,db,null);else File.Move(temp,db);
        }
        static string HashFile(string file){
            using(var stream=File.OpenRead(file))
            using(var sha=System.Security.Cryptography.SHA256.Create())
                return BitConverter.ToString(sha.ComputeHash(stream));
        }
        static string BackupPath(Slot slot){
            if(String.IsNullOrEmpty(slot.copy)||Path.GetFileName(slot.copy)!=slot.copy||
               !System.Text.RegularExpressions.Regex.IsMatch(slot.copy,@"\A[0-9a-f]{32}\.[a-z0-9]{2,6}\z"))return null;
            return Path.Combine(root,"Originals",slot.copy);
        }
        static void Preserve(Slot slot){
            if(!String.IsNullOrEmpty(slot.copy))return;
            var f=new FileInfo(slot.original);
            if(!f.Exists||f.Length==0||f.Length>128L*1024*1024)
                throw new IOException("Choose a local wallpaper smaller than 128 MB so Donna can save it first.");
            var ext=f.Extension.ToLowerInvariant();
            if(!new[]{".bmp",".jpeg",".jpg",".png",".jfif",".webp",".tif",".tiff",".heic",".avif",".jpe",".gif"}.Contains(ext))
                throw new IOException("Choose a static picture with a supported extension. Your background is unchanged.");
            Directory.CreateDirectory(Path.Combine(root,"Originals"));
            slot.copy=Guid.NewGuid().ToString("N")+ext;
            string backup=BackupPath(slot);
            using(var source=File.OpenRead(f.FullName))
            using(var dest=new FileStream(backup,FileMode.CreateNew,FileAccess.Write,FileShare.None)){
                source.CopyTo(dest);dest.Flush(true);
            }
            slot.digest=HashFile(backup);
            if(HashFile(f.FullName)!=slot.digest)throw new IOException("Your original wallpaper changed while being saved. Try again.");
        }
        static string Original(Slot slot){
            if(File.Exists(slot.original))return slot.original;
            var file=BackupPath(slot);
            if(file!=null&&File.Exists(file)&&HashFile(file)==slot.digest)return file;
            return null;
        }
        static bool BackgroundManaged(IDesktopWallpaper wallpaper){
            // A disconnected remote session is temporary. Never discard
            // recovery information just because Windows has suspended it.
            int status=wallpaper.GetStatus();
            if((status&4)!=0)throw new Exception("Return to the local Windows desktop to finish. Your saved settings are still available.");
            var flag=Registry.GetValue(@"HKEY_CURRENT_USER\Software\Microsoft\Windows\CurrentVersion\Explorer\Wallpapers","BackgroundType",null);
            return (status&2)!=0||flag is int n&&(n==3||n==2);
        }
        internal static object Status(){
            lock(gate){var h=Load();return new {wallpaper=h.screens.Count>0,taskbar=h.bar>=0,menus=!String.IsNullOrEmpty(h.menu),plate=Engraving.ValidSlot(h.plate)?h.plate:""};}
        }
        static string Plate(string edition,bool wide,bool hood,string slot){
            if(edition=="iron"&&Engraving.ValidSlot(slot)){
                string plate=Engraving.FileName(slot,wide);
                if(File.Exists(plate))return plate;
                throw new FileNotFoundException("Open Personalise and save the engraving again.");
            }
            string leaf=edition+(wide?(edition=="doom"&&!hood?"-framed":"-wide"):"")+".png";
            string file=Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"papers",leaf);
            if(!File.Exists(file))throw new FileNotFoundException("The desktop artwork is missing. Reinstall Donna Desk.");
            return file;
        }
        static bool Own(string path){
            if(String.IsNullOrEmpty(path))return false;
            if(Engraving.Own(path))return true;
            string dir=Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"papers");
            return Equal(Path.GetDirectoryName(path),dir)&&new[]{"iron","iron-wide","doom","doom-wide","doom-framed"}.Contains(Path.GetFileNameWithoutExtension(path))&&Equal(Path.GetExtension(path),".png");
        }
        internal static object Personalise(Args a){
            lock(gate){
                var h=Load();
                string next=Engraving.Render(h.plate,a.S("name"));
                if(a.B("desktop")||h.screens.Count>0)return Apply(a,next,a.B("desktop"));
                h.plate=next;Save(h);return Status();
            }
        }
        internal static object Apply(Args a,string plate=null,bool desktop=false){
            lock(gate){
                var h=Load();var before=Load();string theme=a.One("theme","iron","doom");
                if(plate!=null)h.plate=plate;
                int initialBar=desktop?BarState():-1;
                var paper=Desk();
                try{
                    if(BackgroundManaged(paper))throw new Exception("Choose Picture in Windows Background settings first. Donna preserves Spotlight and slideshows.");
                    var changes=new List<Tuple<Slot,string>>();
                    int fit=paper.GetPosition();
                    if(h.fit>=0&&fit!=4)throw new Exception("Your picture fit changed outside Donna. Restore the background first.");
                    for(uint i=0;i<paper.GetMonitorDevicePathCount();i++){
                        string id=paper.GetMonitorDevicePathAt(i);
                        paper.GetMonitorRect(id,out var area);
                        if(area.Box.Height<1||area.Box.Width<1)continue;
                        string file=Plate(theme,area.Box.Width>=area.Box.Height*2,a.B("hood"),h.plate);
                        string prior=paper.GetWallpaper(id)??"";
                        var slot=h.screens.Find(x=>x.id==id);
                        if(slot!=null&&!Equal(slot.ours,prior)&&!Equal(prior,slot.original)&&!Own(prior))
                            throw new Exception("A background was changed outside Donna. Restore first to keep that choice.");
                        if(slot==null){
                            if(String.IsNullOrWhiteSpace(prior)||!File.Exists(prior)||Own(prior))throw new Exception("Choose a static picture that Windows can restore first.");
                            slot=new Slot{id=id,original=prior};h.screens.Add(slot);
                        }
                        Preserve(slot);
                        slot.ours=file;
                        changes.Add(Tuple.Create(slot,prior));
                    }
                    if(changes.Count<1)throw new Exception("No active display for this background.");
                    if(h.fit<0)h.fit=fit;
                    if(desktop&&h.bar<0)h.bar=initialBar;
                    Save(h);
                    try{
                        if(fit!=4)paper.SetPosition(4);
                        foreach(var pair in changes)if(!Equal(pair.Item2,pair.Item1.ours))paper.SetWallpaper(pair.Item1.id,pair.Item1.ours);
                        if(desktop)Taskbar(true);
                    }catch{
                        bool restored=true;
                        foreach(var pair in changes)try{
                            if(Equal(paper.GetWallpaper(pair.Item1.id),pair.Item1.ours))paper.SetWallpaper(pair.Item1.id,pair.Item2);
                        }catch(COMException){restored=false;}
                        try{if(fit!=4&&paper.GetPosition()==4)paper.SetPosition(fit);}catch(COMException){restored=false;}
                        if(desktop&&(initialBar&1)==0)try{SetBar(false);}catch{restored=false;}
                        // Retain the rollback info if any part needs a second attempt.
                        if(restored)Save(before);
                        throw;
                    }
                    return Status();
                }finally{Marshal.FinalReleaseComObject(paper);}
            }
        }
        internal static object Restore(){
            lock(gate){
                var h=Load();
                if(h.screens.Count==0)return Status();
                var paper=Desk();
                try{
                    bool preserve=BackgroundManaged(paper);
                    if(preserve){h.screens.Clear();h.fit=-1;Save(h);return Status();}
                    var active=new HashSet<string>();
                    for(uint i=0;i<paper.GetMonitorDevicePathCount();i++){
                        string id=paper.GetMonitorDevicePathAt(i);
                        paper.GetMonitorRect(id,out var rect);
                        if(rect.Box.Width>0&&rect.Box.Height>0)active.Add(id);
                    }
                    foreach(var slot in h.screens.ToArray()){
                        if(!active.Contains(slot.id))continue;
                        string live=paper.GetWallpaper(slot.id);
                        if(Equal(live,slot.ours)||Own(live)){
                            string original=Original(slot);
                            if(original==null)continue;
                            paper.SetWallpaper(slot.id,original);
                            if(!Equal(paper.GetWallpaper(slot.id),original))continue;
                        }else if(!Equal(live,slot.original))h.fit=-1;
                        h.screens.Remove(slot);
                    }
                    if(h.screens.Count==0){
                        if(h.fit>=0&&h.fit<=5&&paper.GetPosition()==4)paper.SetPosition(h.fit);
                        h.fit=-1;
                    }
                    Save(h);
                    if(h.screens.Count!=0)throw new Exception("A display or its original picture is missing. Reconnect it and try Restore again.");
                    return Status();
                }finally{Marshal.FinalReleaseComObject(paper);}
            }
        }
        [StructLayout(LayoutKind.Sequential)] struct AppBarData {
            public uint size;public IntPtr hwnd;public uint callback,edge;public WindowOps.Rect rect;public IntPtr flags;
        }
        [DllImport("shell32")] static extern UIntPtr SHAppBarMessage(uint msg,ref AppBarData data);
        static int BarState(){
            var data=new AppBarData{size=(uint)Marshal.SizeOf(typeof(AppBarData))};
            return (int)SHAppBarMessage(4,ref data).ToUInt64();
        }
        static void SetBar(bool hide){
            int state=BarState(),desired=hide?state|1:state&~1;
            if(desired==state)return;
            var data=new AppBarData{size=(uint)Marshal.SizeOf(typeof(AppBarData)),flags=(IntPtr)desired};
            SHAppBarMessage(10,ref data);
            if((BarState()&1)!=(desired&1))throw new Exception("Windows did not accept the taskbar change. Check taskbar behaviour in Settings.");
        }
        internal static object Taskbar(bool auto){
            lock(gate){
                var h=Load();
                int state=BarState();
                if(auto&&h.bar<0){h.bar=state;Save(h);}
                if(!auto&&h.bar<0)return Status();
                if(auto)SetBar(true);
                else if((state&1)==1)SetBar((h.bar&1)!=0);
                if(!auto){h.bar=-1;Save(h);}
                return Status();
            }
        }
        internal static bool OwnStartLink(){
            // The installer checks its own creation receipt separately.
            string path=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs),"Donna Desk.lnk");
            if(!File.Exists(path))return false;
            string program=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Programs","Donna Desk","Donna Desk.exe");
            dynamic shell=Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell"));
            dynamic link=shell.CreateShortcut(path);
            return Equal((string)link.TargetPath,program)&&String.IsNullOrEmpty((string)link.Arguments);
        }
        internal static object Folders(bool on){
            lock(gate){
                var h=Load();
                if(!on&&string.IsNullOrEmpty(h.menu))return Status();
                string exe=Path.GetFullPath(Path.Combine(AppDomain.CurrentDomain.BaseDirectory,@"..\..\Donna Desk.exe"));
                string command="\""+exe+"\" --folder \"%1\"";
                using(var entry=Registry.CurrentUser.OpenSubKey(menuPath)){
                    if(entry!=null&&(string.IsNullOrEmpty(h.menu)||!Equal(entry.GetValue("Owner") as string,h.menu)))throw new Exception("Another program owns that menu item.");
                }
                if(on){
                    if(!File.Exists(exe))throw new Exception("Install Donna Desk to add the folder action.");
                    h.menu=command;Save(h);
                    using(var key=Registry.CurrentUser.CreateSubKey(menuPath)){
                        key.SetValue("Owner",command);key.SetValue("","Open in Donna Files");key.SetValue("Icon","\""+exe+"\",0");
                        using(var child=key.CreateSubKey("command"))child.SetValue("",command);
                    }
                }else if(!String.IsNullOrEmpty(h.menu)){
                    using(var key=Registry.CurrentUser.OpenSubKey(menuPath+@"\command")){
                        if(key!=null&&!Equal(key.GetValue("") as string,h.menu))throw new Exception("The folder action was edited elsewhere.");
                    }
                    Registry.CurrentUser.DeleteSubKeyTree(menuPath,false);h.menu="";Save(h);
                }
                return Status();
            }
        }
    }
}
