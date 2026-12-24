// SPDX-License-Identifier: GPL-3.0-or-later
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Linq;
using System.Windows.Automation;

namespace Donna {
    static partial class WindowOps {
        // No injected keystrokes, page scripting, browser debugger or generic Invoke.
        // The only operations are vertical scroll and a neighbouring browser tab.
        internal static object Navigate(Args args) {
            string id=args.S("id"),title=args.S("title"),cmd=args.One("cmd","up","down","next","previous","top","bottom");
            var h=Window(id);
            bool tabs=cmd=="next"||cmd=="previous";
            if(tabs&&!new[]{"chrome","msedge","firefox","brave","vivaldi","opera"}.Contains(ProcessName(Pid(h)),StringComparer.OrdinalIgnoreCase))
                throw new Exception("Tab navigation is available in supported browsers only.");
            var elapsed=Stopwatch.StartNew();
            void Validate(){
                if(elapsed.ElapsedMilliseconds>2450||Window(id)!=h||IsIconic(h)||Title(h).Trim()!=title.Trim())
                    throw new Exception("The window changed. Ask again.");
            }
            Validate();
            var root=AutomationElement.FromHandle(h);
            var walker=TreeWalker.ControlViewWalker;
            var groups=new List<List<SelectionItemPattern>>();
            var scrolls=new List<Tuple<double,ScrollPattern>>();
            int visited=0;
            void Scan(AutomationElement el,int depth,List<SelectionItemPattern> group){
                if(el==null||depth>16||++visited>370||elapsed.ElapsedMilliseconds>2200)return;
                var info=el.Current;var type=info.ControlType;
                if(info.IsOffscreen||!info.IsEnabled||info.IsPassword||type==ControlType.Edit||type==ControlType.ComboBox)return;
                if(tabs){
                    if(type==ControlType.Document)return;
                    if(type==ControlType.Tab){
                        group=new List<SelectionItemPattern>();groups.Add(group);
                    }else if(type==ControlType.TabItem){
                        if(group!=null&&el.TryGetCurrentPattern(SelectionItemPattern.Pattern,out object selection))
                            group.Add((SelectionItemPattern)selection);
                        return;
                    }
                }else if(type==ControlType.Document||type==ControlType.Pane||type==ControlType.List||type==ControlType.DataGrid){
                    var bounds=info.BoundingRectangle;
                    if(!bounds.IsEmpty&&bounds.Width>110&&bounds.Height>110&&el.TryGetCurrentPattern(ScrollPattern.Pattern,out object value)){
                        var pattern=(ScrollPattern)value;
                        if(pattern.Current.VerticallyScrollable)scrolls.Add(Tuple.Create(bounds.Width*bounds.Height,pattern));
                    }
                }
                var child=walker.GetFirstChild(el);
                while(child!=null&&visited<=370&&elapsed.ElapsedMilliseconds<=2200){
                    Scan(child,depth+1,group);child=walker.GetNextSibling(child);
                }
            }
            Scan(root,0,null);
            Validate();
            if(tabs){
                var candidates=groups.Where(g=>g.Count>1&&g.Count(x=>x.Current.IsSelected)==1).ToList();
                if(candidates.Count!=1)throw new Exception("The browser did not expose a single visible tab strip. Use its own tab controls.");
                var group=candidates[0];
                int active=group.FindIndex(x=>x.Current.IsSelected);
                int next=active+(cmd=="next"?1:-1);
                if(active<0||next<0||next>=group.Count)throw new Exception("No visible tab in that direction.");
                Validate();group[next].Select();
            }else{
                var best=scrolls.OrderByDescending(p=>p.Item1).Take(2).ToArray();
                if(best.Length==0||(best.Length>1&&best[1].Item1>=best[0].Item1*.93))
                    throw new Exception("No clear scroll area. Use the app to scroll, then ask again.");
                Validate();
                if(cmd=="top"||cmd=="bottom")best[0].Item2.SetScrollPercent(ScrollPattern.NoScroll,cmd=="top"?0:100);
                else best[0].Item2.Scroll(ScrollAmount.NoAmount,cmd=="down"?ScrollAmount.LargeIncrement:ScrollAmount.LargeDecrement);
            }
            return true;
        }
    }
}
