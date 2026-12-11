// Bản đồ chạy trong WebView. Có API key -> Google Maps; không có -> Leaflet + OpenStreetMap.
// Cả hai cùng cung cấp: setMarkers(groups, fit), flyTo(lat,lng,z) và gửi message ready/pin/tap.

const COMMON_HEAD = `<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
<style>html,body,#map{height:100%;margin:0;background:#e8eef2}</style>`;

const SEND = `function send(o){ window.ReactNativeWebView.postMessage(JSON.stringify(o)); }`;

const googleHtml = (key: string) => `<!DOCTYPE html><html><head>${COMMON_HEAD}</head>
<body><div id="map"></div>
<script>
  ${SEND}
  var map, markers = [];
  function initMap(){
    map = new google.maps.Map(document.getElementById('map'),{
      center:{lat:16,lng:106}, zoom:5, disableDefaultUI:true, gestureHandling:'greedy', clickableIcons:false
    });
    map.addListener('click',function(e){ send({type:'tap',lat:e.latLng.lat(),lng:e.latLng.lng()}); });
    send({type:'ready'});
  }
  function setMarkers(groups, fit){
    markers.forEach(function(m){ m.setMap(null); }); markers = [];
    var b = new google.maps.LatLngBounds();
    groups.forEach(function(g){
      var m = new google.maps.Marker({
        position:{lat:g.lat,lng:g.lng}, map:map,
        label:{text:String(g.count),color:'#fff',fontWeight:'700'},
        icon:{path:google.maps.SymbolPath.CIRCLE,scale:16,fillColor:'#e11d48',fillOpacity:1,strokeColor:'#fff',strokeWeight:2}
      });
      m.addListener('click',function(){ send({type:'pin',ids:g.ids}); });
      markers.push(m); b.extend(m.getPosition());
    });
    if(fit && markers.length){
      map.fitBounds(b,60);
      google.maps.event.addListenerOnce(map,'idle',function(){ if(map.getZoom()>14) map.setZoom(14); });
    }
  }
  function flyTo(lat,lng,z){ map.setCenter({lat:lat,lng:lng}); map.setZoom(z||15); }
  window.gm_authFailure = function(){ send({type:'error',message:'Google Maps API key không hợp lệ hoặc chưa bật thanh toán / Maps JavaScript API.'}); };
</script>
<script async src="https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&callback=initMap&language=vi"></script>
</body></html>`;

const osmHtml = `<!DOCTYPE html><html><head>${COMMON_HEAD}
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"/>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<style>
  .pin{background:#e11d48;color:#fff;border:2px solid #fff;border-radius:50% 50% 50% 0;transform:rotate(-45deg);
       width:30px;height:30px;box-shadow:0 2px 6px rgba(0,0,0,.4)}
  .pin span{display:block;transform:rotate(45deg);text-align:center;line-height:26px;font:700 13px sans-serif}
</style></head>
<body><div id="map"></div>
<script>
  ${SEND}
  var map = L.map('map',{zoomControl:false}).setView([16.0,106.0],5);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19, attribution:'© OpenStreetMap'}).addTo(map);
  var layer = L.layerGroup().addTo(map);
  function setMarkers(groups, fit){
    layer.clearLayers();
    var pts=[];
    groups.forEach(function(g){
      var icon = L.divIcon({className:'',iconSize:[30,30],iconAnchor:[15,30],
        html:'<div class="pin"><span>'+g.count+'</span></div>'});
      L.marker([g.lat,g.lng],{icon:icon}).addTo(layer).on('click',function(){ send({type:'pin',ids:g.ids}); });
      pts.push([g.lat,g.lng]);
    });
    if(fit && pts.length){ map.fitBounds(pts,{padding:[60,60],maxZoom:14}); }
  }
  function flyTo(lat,lng,z){ map.setView([lat,lng],z||15); }
  map.on('click',function(e){ send({type:'tap',lat:e.latlng.lat,lng:e.latlng.lng}); });
  send({type:'ready'});
</script></body></html>`;

export const buildMapHtml = (googleKey: string) => (googleKey ? googleHtml(googleKey) : osmHtml);
