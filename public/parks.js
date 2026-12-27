// The 64 national parks as of December 2026: name|states|note
const P=`Acadia|Maine
American Samoa|American Samoa
Arches|Utah
Badlands|South Dakota
Big Bend|Texas
Biscayne|Florida
Black Canyon of the Gunnison|Colorado
Bryce Canyon|Utah
Canyonlands|Utah
Capitol Reef|Utah
Carlsbad Caverns|New Mexico
Channel Islands|California
Chiricahua|Arizona|new in October 2026
Congaree|South Carolina
Crater Lake|Oregon
Cuyahoga Valley|Ohio
Death Valley|California, Nevada
Denali|Alaska
Dry Tortugas|Florida
Everglades|Florida
Gates of the Arctic|Alaska
Gateway Arch|Missouri
Glacier|Montana
Glacier Bay|Alaska
Grand Canyon|Arizona
Grand Teton|Wyoming
Great Basin|Nevada
Great Sand Dunes|Colorado
Great Smoky Mountains|North Carolina, Tennessee
Guadalupe Mountains|Texas
Haleakalā|Hawaii
Hawaiʻi Volcanoes|Hawaii
Hot Springs|Arkansas
Indiana Dunes|Indiana
Isle Royale|Michigan
Joshua Tree|California
Katmai|Alaska
Kenai Fjords|Alaska
Kings Canyon|California
Kobuk Valley|Alaska
Lake Clark|Alaska
Lassen Volcanic|California
Mammoth Cave|Kentucky
Mesa Verde|Colorado
Mount Rainier|Washington
New River Gorge|West Virginia
North Cascades|Washington
Olympic|Washington
Petrified Forest|Arizona
Pinnacles|California
Redwood|California
Rocky Mountain|Colorado
Saguaro|Arizona
Sequoia|California
Shenandoah|Virginia
Theodore Roosevelt|North Dakota
Virgin Islands|US Virgin Islands
Voyageurs|Minnesota
White Sands|New Mexico
Wind Cave|South Dakota
Wrangell–St. Elias|Alaska
Yellowstone|Wyoming, Montana, Idaho
Yosemite|California
Zion|Utah`.split('\n').map(l=>{const [name,st,note]=l.split('|');return{name,st,note,states:st.split(', '),id:plain(name).replace(/[^a-z]+/g,'-')}});
function plain(s){return s.normalize('NFD').replace(/[\u0300-\u036f\u02bb]/g,'').toLowerCase()}

// x,y of each park on a 975 by 632 US map (Alaska, Hawaii, American Samoa and the Virgin Islands are insets)
const XY={"acadia":[941.2,110.6],"american-samoa":[422.6,601.4],"arches":[260.8,288.5],"badlands":[392,185.9],"big-bend":[354.6,515.4],"biscayne":[825.4,574.6],"black-canyon-of-the-gunnison":[292.6,295.3],"bryce-canyon":[211.3,306.5],"canyonlands":[252.9,298.5],"capitol-reef":[231.3,295.2],"carlsbad-caverns":[337,447.3],"channel-islands":[65.3,358.8],"chiricahua":[243.4,440.2],"congaree":[781.8,394.9],"crater-lake":[72.3,149.2],"cuyahoga-valley":[741.6,228.3],"death-valley":[123.6,320.2],"denali":[109.1,527.6],"dry-tortugas":[771.6,606.1],"everglades":[809.3,584.8],"gates-of-the-arctic":[98.8,492.6],"gateway-arch":[599.9,303.5],"glacier":[227.5,49.6],"glacier-bay":[166.2,557.5],"grand-canyon":[206.1,340.7],"grand-teton":[257.4,171.2],"great-basin":[180.3,267.9],"great-sand-dunes":[329.3,318.8],"great-smoky-mountains":[725.1,359.3],"guadalupe-mountains":[328.2,452.2],"haleakala":[302.9,562.4],"hawaii-volcanoes":[323.9,592.6],"hot-springs":[552.7,400.1],"indiana-dunes":[648.3,230.3],"isle-royale":[611.8,86.6],"joshua-tree":[128.2,378.6],"katmai":[92.5,566.4],"kenai-fjords":[113.9,554.5],"kings-canyon":[96,300.7],"kobuk-valley":[80.6,493.8],"lake-clark":[98.9,546.7],"lassen-volcanic":[66.9,205.8],"mammoth-cave":[674.9,330.6],"mesa-verde":[275.1,325.2],"mount-rainier":[101.7,65.2],"new-river-gorge":[760.9,298.8],"north-cascades":[120.9,27.3],"olympic":[82.7,33.4],"petrified-forest":[245.2,369.8],"pinnacles":[48.6,296.1],"redwood":[31.4,176.3],"rocky-mountain":[334.2,257.8],"saguaro":[222.3,431.5],"sequoia":[91.8,308.3],"shenandoah":[806.5,280.2],"theodore-roosevelt":[382.3,112],"virgin-islands":[925,574],"voyageurs":[545.4,81.3],"white-sands":[305.5,430.2],"wind-cave":[375.7,188.9],"wrangell-st-elias":[142.4,542.4],"yellowstone":[265.2,152.4],"yosemite":[85.2,273.7],"zion":[194.9,309.8]};
const ids = new Set(P.map((p) => p.id));
