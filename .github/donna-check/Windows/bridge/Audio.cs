// SPDX-License-Identifier: GPL-3.0-or-later
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Globalization;
using System.Linq;
using System.Runtime.InteropServices;
using System.Speech.Recognition;
using System.Speech.Synthesis;
using System.Threading.Tasks;
using Windows.Media.Control;
using Windows.Foundation;

namespace Donna {
    // Core Audio for the current default endpoint. No drivers and no changes to system routing.
    static class Mixer {
        [ComImport,Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
        interface IDevices{
            void EnumAudioEndpoints(int flow,uint state,out IntPtr result);
            void GetDefaultAudioEndpoint(int flow,int role,out IDevice device);
        }
        [ComImport,Guid("D666063F-1587-4E43-81F1-B948E807363F"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
        interface IDevice{
            void Activate(ref Guid iid,uint context,IntPtr args,[MarshalAs(UnmanagedType.IUnknown)]out object result);
        }
        [ComImport,Guid("5CDF2C82-841E-4546-9722-0CF74078229A"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
        interface IVolume{
            void RegisterControlChangeNotify(IntPtr callback); void UnregisterControlChangeNotify(IntPtr callback);
            void GetChannelCount(out uint count);void SetMasterVolumeLevel(float db,ref Guid context);
            void SetMasterVolumeLevelScalar(float level,ref Guid context);
            void GetMasterVolumeLevel(out float db);void GetMasterVolumeLevelScalar(out float level);
            void SetChannelVolumeLevel(uint i,float db,ref Guid context);void SetChannelVolumeLevelScalar(uint i,float level,ref Guid context);
            void GetChannelVolumeLevel(uint i,out float db);void GetChannelVolumeLevelScalar(uint i,out float level);
            void SetMute([MarshalAs(UnmanagedType.Bool)]bool mute,ref Guid context);
            void GetMute([MarshalAs(UnmanagedType.Bool)]out bool mute);
        }
        [ComImport,Guid("77AA99A0-1BD6-484F-8BC7-2C654C9A9B6F"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
        interface IManager{
            void GetAudioSessionControl(IntPtr s,uint f,out IntPtr c);void GetSimpleAudioVolume(IntPtr s,uint f,out IntPtr c);
            void GetSessionEnumerator(out ISessions sessions);
        }
        [ComImport,Guid("E2F5BB11-0570-40CA-ACDD-3AA01277DEE8"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
        interface ISessions{
            void GetCount(out int count);void GetSession(int index,[MarshalAs(UnmanagedType.IUnknown)]out object session);
        }
        [ComImport,Guid("BFB7FF88-7239-4FC9-8FA2-07C950BE9C6D"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
        interface IControl{
            void GetState(out int state);void GetDisplayName([MarshalAs(UnmanagedType.LPWStr)]out string name);
            void SetDisplayName(IntPtr s,ref Guid g);void GetIconPath(out IntPtr path);void SetIconPath(IntPtr path,ref Guid g);
            void GetGroupingParam(out Guid group);void SetGroupingParam(ref Guid group,ref Guid ctx);
            void RegisterAudioSessionNotification(IntPtr a);void UnregisterAudioSessionNotification(IntPtr a);
            void GetSessionIdentifier(out IntPtr s);
            void GetSessionInstanceIdentifier([MarshalAs(UnmanagedType.LPWStr)]out string id);
            void GetProcessId(out int pid);
        }
        [ComImport,Guid("87CE5498-68D6-44E5-9215-6DA47EF883D8"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
        interface ISimple{
            void SetMasterVolume(float level,ref Guid g);void GetMasterVolume(out float level);
            void SetMute([MarshalAs(UnmanagedType.Bool)]bool m,ref Guid g);void GetMute([MarshalAs(UnmanagedType.Bool)]out bool mute);
        }
        static void Drop(object o){if(o!=null&&Marshal.IsComObject(o))Marshal.ReleaseComObject(o);}
        static T Activate<T>(IDevice device){
            var g=typeof(T).GUID;device.Activate(ref g,23,IntPtr.Zero,out var result);return (T)result;
        }
        internal static object Execute(string action,Args a){
            var entries=new List<object>();bool applied=action=="audio";
            string target=a.S("id");float value=Math.Max(0,Math.Min(100,a.I("value")))/100f;
            var empty=Guid.Empty;
            var devices=(IDevices)Activator.CreateInstance(Type.GetTypeFromCLSID(new Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")));
            try{
                for(int i=0;i<2;i++){
                    IDevice device=null;IVolume main=null;IManager manager=null;ISessions sessions=null;
                    try{
                        devices.GetDefaultAudioEndpoint(i,1,out device);
                        main=Activate<IVolume>(device);
                        var name=i==0?"Speakers":"Microphone";
                        var id=i==0?"master":"mic";
                        if(!applied && id==target){
                            if(action=="volume")main.SetMasterVolumeLevelScalar(value,ref empty);
                            else main.SetMute(a.B("mute"),ref empty);
                            applied=true;
                        }
                        main.GetMasterVolumeLevelScalar(out float n);main.GetMute(out bool muted);
                        entries.Add(new {id,name,level=(int)Math.Round(n*100),muted});
                        if(i==1)continue;
                        manager=Activate<IManager>(device);manager.GetSessionEnumerator(out sessions);
                        sessions.GetCount(out var count);
                        for(int j=0;j<count;j++){
                            object instance=null;
                            try{
                                sessions.GetSession(j,out instance);
                                var control=(IControl)instance;
                                control.GetState(out var state);if(state==2)continue;
                                control.GetSessionInstanceIdentifier(out var sid);control.GetProcessId(out var pid);
                                string app="System sounds";
                                if(pid>0)using(var proc=Process.GetProcessById(pid))app=proc.ProcessName;
                                var session=(ISimple)instance;
                                string key="app:"+pid+":"+sid.GetHashCode().ToString("x8");
                                if(!applied && key==target){
                                    if(action=="volume")session.SetMasterVolume(value,ref empty);else session.SetMute(a.B("mute"),ref empty);
                                    applied=true;
                                }
                                session.GetMasterVolume(out float gain);session.GetMute(out bool quiet);
                                entries.Add(new {id=key,name=app,level=(int)Math.Round(gain*100),muted=quiet,pid});
                            }catch(COMException){}catch(ArgumentException){}catch(InvalidCastException){}
                            finally{Drop(instance);}
                        }
                    }catch(COMException){}finally{Drop(sessions);Drop(manager);Drop(main);Drop(device);}
                }
            }finally{Drop(devices);}
            if(!applied)throw new Exception("The audio device or app changed. Refresh the mixer.");
            return entries;
        }
    }
    static class Media{
        // Project IAsyncOperation directly. There is no dependency on a NuGet-specific
        // System.Runtime.WindowsRuntime that may not be installed on a user's PC.
        static Task<T> Await<T>(IAsyncOperation<T> operation){
            var done=new TaskCompletionSource<T>(TaskCreationOptions.RunContinuationsAsynchronously);
            operation.Completed=(op,status)=>{
                try{
                    if(status==AsyncStatus.Canceled)done.TrySetCanceled();
                    else if(status==AsyncStatus.Error)done.TrySetException(op.ErrorCode??new Exception("Media player unavailable."));
                    else done.TrySetResult(op.GetResults());
                }catch(Exception e){done.TrySetException(e);}
                finally{try{op.Close();}catch{}}
            };
            return done.Task;
        }
        internal static async Task<object> Handle(string kind,Args a){
            var sessions=await Await(GlobalSystemMediaTransportControlsSessionManager.RequestAsync());
            var playing=sessions.GetCurrentSession();
            if(kind=="transport" && a.B("spotify")){
                var source=sessions.GetSessions().Where(s=>{
                    var id=s.SourceAppUserModelId??"";
                    return id.Equals("Spotify",StringComparison.OrdinalIgnoreCase) ||
                           id.Equals("Spotify.exe",StringComparison.OrdinalIgnoreCase) ||
                           id.StartsWith("SpotifyAB.SpotifyMusic_",StringComparison.OrdinalIgnoreCase) ||
                           id.EndsWith(@"\Spotify.exe",StringComparison.OrdinalIgnoreCase);
                }).Take(2).ToList();
                if(source.Count!=1)throw new Exception("Use one active Spotify player and try again.");
                playing=source[0];
            }
            if(playing==null)return null;
            if(kind=="transport"){
                switch(a.One("op","previous","next","play","pause","toggle","seek")){
                    case "seek":{
                        if(playing.GetPlaybackInfo().Controls.IsPlaybackPositionEnabled!=true)throw new Exception("Seeking unavailable.");
                        long milliseconds=a.I("milliseconds",-1);
                        if(milliseconds<0||milliseconds>playing.GetTimelineProperties().EndTime.TotalMilliseconds)throw new Exception("Position outside the track.");
                        return await Await(playing.TryChangePlaybackPositionAsync(milliseconds*TimeSpan.TicksPerMillisecond));
                    }
                    case "previous":return await Await(playing.TrySkipPreviousAsync());
                    case "next":return await Await(playing.TrySkipNextAsync());
                    case "play":return await Await(playing.TryPlayAsync());
                    case "pause":return await Await(playing.TryPauseAsync());
                    default:return await Await(playing.TryTogglePlayPauseAsync());
                }
            }
            var data=await Await(playing.TryGetMediaPropertiesAsync());
            var position=playing.GetTimelineProperties();
            return new {title=data.Title,artist=data.Artist,album=data.AlbumTitle,source=playing.SourceAppUserModelId,
                playing=playing.GetPlaybackInfo()?.PlaybackStatus==GlobalSystemMediaTransportControlsSessionPlaybackStatus.Playing,
                seekable=playing.GetPlaybackInfo()?.Controls.IsPlaybackPositionEnabled==true,
                current=position.Position.TotalSeconds,seconds=position.EndTime.TotalSeconds};
        }
    }
    static class Speech {
        static SpeechRecognitionEngine input;
        static SpeechSynthesizer output;
        static System.Windows.Forms.Timer timeout;
        internal static bool Available(){try{return SpeechRecognitionEngine.InstalledRecognizers().Count>0;}catch{return false;}}
        internal static void Listen(bool dictation){
            Stop();
            var all=SpeechRecognitionEngine.InstalledRecognizers();
            var chosen=all.FirstOrDefault(x=>x.Culture.Name==CultureInfo.CurrentUICulture.Name)??all.FirstOrDefault(x=>x.Culture.TwoLetterISOLanguageName=="en")??all.FirstOrDefault();
            if(chosen==null)throw new Exception("Install a Windows speech recognition language first.");
            var engine=new SpeechRecognitionEngine(chosen);
            input=engine;
            try{
                engine.SetInputToDefaultAudioDevice();
                engine.LoadGrammar(new DictationGrammar());
                engine.InitialSilenceTimeout=TimeSpan.FromSeconds(9);
                engine.EndSilenceTimeout=TimeSpan.FromMilliseconds(dictation?1100:650);
                engine.SpeechRecognized+=(_,e)=>{
                    if(input==engine&&e.Result!=null)Host.Event("speech",new {text=e.Result.Text,confidence=e.Result.Confidence});
                };
                engine.RecognizeCompleted+=(_,e)=>{
                    if(input==engine)Host.current?.BeginInvoke((Action)(()=>{if(input==engine)Stop();}));
                };
                timeout=new System.Windows.Forms.Timer {Interval=dictation?90000:18000};
                timeout.Tick+=(_,e)=>Stop();timeout.Start();
                engine.RecognizeAsync(dictation?RecognizeMode.Multiple:RecognizeMode.Single);
            }catch{Stop();throw;}
        }
        internal static void Say(string text){
            Stop();if(string.IsNullOrWhiteSpace(text))return;
            output=new SpeechSynthesizer();
            output.SpeakAsync(text.Substring(0,Math.Min(6000,text.Length)));
        }
        internal static void Stop(){
            timeout?.Stop();timeout?.Dispose();timeout=null;
            if(input!=null){
                var prev=input;input=null;
                try{prev.RecognizeAsyncCancel();}catch(InvalidOperationException){}
                prev.Dispose();Host.Event("voiceEnded");
            }
            if(output!=null){var old=output;output=null;old.SpeakAsyncCancelAll();old.Dispose();}
        }
    }
}
