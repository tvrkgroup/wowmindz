// SPDX-License-Identifier: GPL-3.0-or-later
using System;
using System.IO;
using System.Text;
using System.Drawing;
using System.Drawing.Imaging;
using System.Drawing.Drawing2D;
using System.Globalization;
using System.Text.RegularExpressions;

namespace Donna {
    // The original artwork is read-only. Two alternating slots let Windows observe a
    // new path, even when the user just changes their inscription in the same edition.
    static class Engraving {
        static readonly string root=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Donna Desk","Recovery","Art");
        internal static string Validate(string raw){
            string value=Regex.Replace(raw.Normalize(NormalizationForm.FormC).Trim(),@" +"," ");
            if(!Regex.IsMatch(value,@"\A[\p{L}\p{Nd}][\p{L}\p{M}\p{Nd} .’'\-]{0,11}\z") ||
               !Regex.IsMatch(value,@"[\p{L}\p{Nd}]\p{M}*\.?\z"))
                throw new ArgumentException("Use a name or initials with up to 12 characters.");
            return value;
        }
        internal static bool ValidSlot(string id)=>id=="a"||id=="b";
        internal static string FileName(string slot,bool wide,string ext=".png"){
            if(!ValidSlot(slot))throw new ArgumentException("Unknown edition.");
            return Path.Combine(root,slot,(wide?"iron-wide":"iron")+ext);
        }
        internal static bool Own(string path){
            foreach(string slot in new[]{"a","b"})foreach(bool wide in new[]{true,false})
                if(String.Equals(path,FileName(slot,wide),StringComparison.OrdinalIgnoreCase))return true;
            return false;
        }
        internal static string Render(string old,string name){
            string phrase="PROOF THAT "+Validate(name).ToUpperInvariant()+" HAS A HEART";
            string next=old=="a"?"b":"a";
            Directory.CreateDirectory(Path.Combine(root,next));
            foreach(bool wide in new[]{false,true}){
                string dst=FileName(next,wide);
                string source=Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"papers",Path.GetFileName(dst));
                using(var image=new Bitmap(source)){
                    if(image.Width!=(wide?3440:3928)||image.Height!=(wide?1440:1964))
                        throw new InvalidDataException("Reinstall the original Donna wallpaper files.");
                    using(var g=Graphics.FromImage(image)){
                        float scale=image.Height*(wide?.297f:.275f)/500f;
                        g.SmoothingMode=SmoothingMode.AntiAlias;
                        g.PixelOffsetMode=PixelOffsetMode.HighQuality;
                        g.TranslateTransform(image.Width*.5f,image.Height*.5f);
                        g.ScaleTransform(scale,scale);
                        // Cover just the lettering between the etched rings.
                        using(var pen=new Pen(Color.FromArgb(17,15,16),35))
                            g.DrawArc(pen,-207,-207,414,414,-215,250);
                        var chars=StringInfo.GetTextElementEnumerator(phrase);
                        int count=StringInfo.ParseCombiningCharacters(phrase).Length, i=0;
                        using(var family=new FontFamily("Segoe UI"))
                        using(var ink=new SolidBrush(Color.FromArgb(237,209,166)))
                        using(var format=(StringFormat)StringFormat.GenericTypographic.Clone()){
                            while(chars.MoveNext()){
                                string glyph=chars.GetTextElement();
                                float angle=-121f+242f*i++/(count-1);
                                if(glyph==" ")continue;
                                var state=g.Save();
                                try{
                                    g.RotateTransform(angle);
                                    using(var path=new GraphicsPath()){
                                        path.AddString(glyph,family,(int)FontStyle.Bold,23.5f,PointF.Empty,format);
                                        var b=path.GetBounds();
                                        if(b.Width<.1f||b.Height<.1f)continue;
                                        float fit=Math.Min(1,Math.Min(20f/b.Width,23.5f/b.Height));
                                        g.TranslateTransform(0,-207);
                                        g.ScaleTransform(fit,fit);
                                        g.TranslateTransform(-b.Left-b.Width*.5f,-b.Top-b.Height*.5f);
                                        g.FillPath(ink,path);
                                    }
                                }finally{g.Restore(state);}
                            }
                        }
                    }
                    Write(image,dst,ImageFormat.Png);
                    using(var small=new Bitmap(1280,(int)Math.Round(1280.0*image.Height/image.Width))){
                        using(var g=Graphics.FromImage(small)){
                            g.InterpolationMode=InterpolationMode.HighQualityBicubic;
                            g.DrawImage(image,0,0,small.Width,small.Height);
                        }
                        Write(small,FileName(next,wide,".jpg"),ImageFormat.Jpeg);
                    }
                }
            }
            return next;
        }
        static void Write(Bitmap value,string target,ImageFormat type){
            string temp=target+"."+Guid.NewGuid().ToString("N")+".tmp";
            try{
                using(var outFile=new FileStream(temp,FileMode.CreateNew,FileAccess.Write,FileShare.None)){
                    value.Save(outFile,type);
                    outFile.Flush(true);
                }
                if(File.Exists(target))File.Replace(temp,target,null);else File.Move(temp,target);
            }finally{if(File.Exists(temp))File.Delete(temp);}
        }
    }
}
