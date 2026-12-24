// SPDX-License-Identifier: GPL-3.0-or-later
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Management;
using System.Net;
using System.Net.NetworkInformation;
using System.Runtime.InteropServices;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Win32;

namespace Donna {
    static partial class WindowOps {
        [DllImport("shell32")] static extern int SHGetKnownFolderPath([MarshalAs(UnmanagedType.LPStruct)] Guid id, uint flags, IntPtr token, out IntPtr path);
        [DllImport("kernel32")] static extern bool GetSystemPowerStatus(out PowerInfo power);
        [StructLayout(LayoutKind.Sequential)] struct PowerInfo {public byte ac,flag,percent,saver;public int life,full;}
        internal static bool BatterySaver()=>GetSystemPowerStatus(out var info)&&info.saver==1;
        internal static object Battery() {
            if(!GetSystemPowerStatus(out var b))return null;
            return new {plugged=b.ac==1, saver=b.saver==1, percent=b.percent<=100?(int)b.percent:-1, charging=(b.flag&8)!=0, remaining=b.life};
        }
        internal static object Known(){
            string Place(Environment.SpecialFolder f)=>Environment.GetFolderPath(f);
            string downloads=Path.Combine(Place(Environment.SpecialFolder.UserProfile),"Downloads");
            if(SHGetKnownFolderPath(new Guid("374DE290-123F-4565-9164-39C4925E467B"),0,IntPtr.Zero,out var p)==0){
                downloads=Marshal.PtrToStringUni(p);Marshal.FreeCoTaskMem(p);
            }
            return new {home=Place(Environment.SpecialFolder.UserProfile),desktop=Place(Environment.SpecialFolder.DesktopDirectory),
                documents=Place(Environment.SpecialFolder.MyDocuments),pictures=Place(Environment.SpecialFolder.MyPictures),
                videos=Place(Environment.SpecialFolder.MyVideos),music=Place(Environment.SpecialFolder.MyMusic),downloads,
                programs=Place(Environment.SpecialFolder.Programs),common=Place(Environment.SpecialFolder.CommonPrograms),
                drives=DriveInfo.GetDrives().Where(d=>d.DriveType==DriveType.Fixed&&d.IsReady).Select(d=>d.Name).ToArray()};
        }
        static readonly string[] locations={@"SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall",@"SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall"};
        internal static object Installed(){
            var rows=new List<object>();var seen=new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            foreach(var key in new[]{Registry.LocalMachine,Registry.CurrentUser})foreach(var relative in locations){
                using(var baseKey=key.OpenSubKey(relative)){
                    if(baseKey==null)continue;
                    foreach(var name in baseKey.GetSubKeyNames())try{
                        using(var reg=baseKey.OpenSubKey(name)){
                            string title=(reg?.GetValue("DisplayName") as string??"").Trim();
                            if(title.Length<1||!seen.Add(title)||reg.GetValue("SystemComponent") as int? ==1)continue;
                            rows.Add(new {name=title,publisher=reg.GetValue("Publisher") as string,version=reg.GetValue("DisplayVersion") as string,
                                date=reg.GetValue("InstallDate") as string, kb=reg.GetValue("EstimatedSize") as int? ?? 0});
                        }
                    }catch(UnauthorizedAccessException){}catch(System.Security.SecurityException){}
                }
            }
            return rows.ToArray();
        }
        static HashSet<string> approved=new HashSet<string>(StringComparer.Ordinal);
        internal static Task<object> Apps(){
            var pending=new TaskCompletionSource<object>(TaskCreationOptions.RunContinuationsAsynchronously);
            var t=new Thread(()=>{
                var rows=new List<object>();
                var discovered=new HashSet<string>(StringComparer.Ordinal);
                try{
                    dynamic shell=Activator.CreateInstance(Type.GetTypeFromProgID("Shell.Application"));
                    dynamic folder=shell.NameSpace("shell:AppsFolder");
                    dynamic items=folder.Items();
                    int count=Math.Min((int)items.Count,3500);
                    for(int n=0;n<count;n++){
                        try{
                            dynamic item=items.Item(n);
                            string name=item.Name, id=item.Path;
                            if(string.IsNullOrWhiteSpace(name)||name.Length>180||string.IsNullOrWhiteSpace(id)||id.Length>400||id.Any(Char.IsControl))continue;
                            if(id.Contains(@"\")||id.Contains("/")||id.Contains(":")||id.Contains("\"")||id.Contains("..")||!discovered.Add(id))continue;
                            rows.Add(new {id,name});
                        }catch(COMException){}
                    }
                    approved=discovered;
                    pending.TrySetResult(rows.ToArray());
                }catch(Exception e){pending.TrySetException(e);}
            }){Name="Donna installed applications",IsBackground=true};
            t.SetApartmentState(ApartmentState.STA);t.Start();return pending.Task;
        }
        internal static object Activate(Args a){
            string id=a.S("id");
            if(!approved.Contains(id))throw new Exception("Refresh the app library first.");
            Process.Start(new ProcessStartInfo(@"shell:AppsFolder\"+id){UseShellExecute=true});
            return true;
        }
        internal static object Settings(Args a){
            string key=a.One("page","appsfeatures","windowsupdate","appsforwebsites","defaultapps","startupapps","storagesense","storagerecommendations","autoplay","powersleep","batterysaver","network-status","network-wifi","bluetooth","display","sound","apps-volume","notifications","personalization-colors","themes","personalization-background","taskbar","mousetouchpad","mouse","easeofaccess-keyboard","easeofaccess-visualeffects","privacy-microphone","privacy-webcam","privacy-notifications","clipboard","dateandtime","multitasking","nightlight","display-advanced","about","focusassist");
            Process.Start(new ProcessStartInfo("ms-settings:"+key){UseShellExecute=true});
            return true;
        }
        internal static object Metrics(){
            var networks=new List<object>();var disks=new List<object>();
            foreach(var n in NetworkInterface.GetAllNetworkInterfaces().Where(n=>n.OperationalStatus==OperationalStatus.Up&&n.NetworkInterfaceType!=NetworkInterfaceType.Loopback))try{
                var counts=n.GetIPv4Statistics();
                networks.Add(new {name=n.Name,down=counts.BytesReceived,up=counts.BytesSent,speed=n.Speed,
                    ip=n.GetIPProperties().UnicastAddresses.FirstOrDefault(p=>p.Address.AddressFamily==System.Net.Sockets.AddressFamily.InterNetwork)?.Address.ToString()});
            }catch(NetworkInformationException){}
            foreach(var d in DriveInfo.GetDrives().Where(d=>d.DriveType==DriveType.Fixed))try{
                if(d.IsReady)disks.Add(new {name=d.Name,capacity=d.TotalSize,free=d.AvailableFreeSpace});
            }catch(IOException){}
            return new {battery=Battery(),disks,networks};
        }
        internal static object Processes(){
            var list=new List<object>();
            foreach(var p in Process.GetProcesses()){
                using(p)try{list.Add(new {id=p.Id,name=p.ProcessName,mem=p.WorkingSet64,cpu=p.TotalProcessorTime.TotalMilliseconds});}catch(Exception){}
            }
            return list;
        }
        [DllImport("iphlpapi",SetLastError=true)]static extern uint GetExtendedTcpTable(IntPtr table,ref int size,bool sort,int family,int kind,uint reserved);
        internal static object Ports(){
            var list=new List<object>();
            foreach(int family in new[]{2,23}){
                int size=0;GetExtendedTcpTable(IntPtr.Zero,ref size,true,family,3,0);
                if(size<4||size>32000000)continue;
                var memory=Marshal.AllocHGlobal(size);
                try{
                    if(GetExtendedTcpTable(memory,ref size,true,family,3,0)!=0)continue;
                    int items=Marshal.ReadInt32(memory);int stride=family==2?24:56;
                    for(int i=0;i<items&&4+(i+1)*stride<=size;i++){
                        var ptr=IntPtr.Add(memory,4+i*stride);
                        var address=new byte[family==2?4:16];Marshal.Copy(IntPtr.Add(ptr,family==2?4:0),address,0,address.Length);
                        int pid=Marshal.ReadInt32(ptr,stride-4),offset=family==2?8:20;
                        int port=256*Marshal.ReadByte(ptr,offset)+Marshal.ReadByte(ptr,offset+1);
                        list.Add(new {pid,port,app=ProcessName(pid),address=new IPAddress(address).ToString()});
                    }
                }finally{Marshal.FreeHGlobal(memory);}
            }
            return list;
        }
        internal static object Brightness(Args a){
            bool write=a.I("value",-1)>=0;
            using(var query=new ManagementObjectSearcher(@"root\wmi","SELECT * FROM "+(write?"WmiMonitorBrightnessMethods":"WmiMonitorBrightness"))){
                using(var items=query.Get()){
                    foreach(ManagementObject result in items)using(result){
                        if(write){int n=Math.Min(100,Math.Max(5,a.I("value")));result.InvokeMethod("WmiSetBrightness",new object[]{0u,(byte)n});return n;}
                        return Convert.ToInt32(result["CurrentBrightness"]);
                    }
                }
            }
            throw new Exception("This monitor uses its own brightness controls.");
        }
    }
}
