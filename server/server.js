import http from "node:http";
import { WebSocketServer, WebSocket } from "ws";
import { randomBytes } from "node:crypto";

const PORT = Number(process.env.PORT || 10000);
const MAX_PLAYERS = 20;
const rooms = new Map();
const server = http.createServer((req,res) => {
  if (req.url === "/health") {
    res.writeHead(200, {"content-type":"application/json"});
    return res.end(JSON.stringify({ok:true,service:"battle-royale-realtime",rooms:rooms.size}));
  }
  res.writeHead(200, {"content-type":"text/plain; charset=utf-8"});
  res.end("Battle Royale 3D realtime server");
});
const wss = new WebSocketServer({server, maxPayload:4096});

function roomCode(){ return randomBytes(3).toString("hex").toUpperCase(); }
function send(ws,data){ if(ws.readyState===WebSocket.OPEN) ws.send(JSON.stringify(data)); }
function broadcast(room,data,except=null){ for(const p of room.players.values()) if(p.ws!==except) send(p.ws,data); }
function publicPlayers(room){ return [...room.players.values()].map(({id,name,x,z,rot})=>({id,name,x,z,rot})); }
function leave(ws){
  const code=ws.roomCode;
  if(!code) return;
  const room=rooms.get(code);
  if(room){ room.players.delete(ws.playerId); broadcast(room,{type:"players",players:publicPlayers(room)}); if(!room.players.size) rooms.delete(code); }
  ws.roomCode=null;
}
wss.on("connection",ws=>{
  ws.on("message",raw=>{
    let msg; try{msg=JSON.parse(raw.toString())}catch{return send(ws,{type:"error",message:"Mensagem inválida"});}
    if(msg.type==="create"){
      leave(ws);
      let code; do{code=roomCode()}while(rooms.has(code));
      const room={players:new Map()};
      rooms.set(code,room);
      ws.playerId=randomBytes(8).toString("hex"); ws.roomCode=code;
      room.players.set(ws.playerId,{ws,id:ws.playerId,name:String(msg.name||"Jogador").slice(0,16),x:0,z:0,rot:0});
      return send(ws,{type:"joined",room:code,id:ws.playerId,players:publicPlayers(room)});
    }
    if(msg.type==="join"){
      const code=String(msg.room||"").toUpperCase().replace(/[^A-Z0-9]/g,"");
      const room=rooms.get(code);
      if(!room) return send(ws,{type:"error",message:"Sala não encontrada"});
      if(room.players.size>=MAX_PLAYERS) return send(ws,{type:"error",message:"Sala cheia"});
      leave(ws); ws.playerId=randomBytes(8).toString("hex"); ws.roomCode=code;
      room.players.set(ws.playerId,{ws,id:ws.playerId,name:String(msg.name||"Jogador").slice(0,16),x:0,z:0,rot:0});
      send(ws,{type:"joined",room:code,id:ws.playerId,players:publicPlayers(room)});
      return broadcast(room,{type:"players",players:publicPlayers(room)},ws);
    }
    if(msg.type==="state" && ws.roomCode){
      const room=rooms.get(ws.roomCode), p=room?.players.get(ws.playerId);
      if(!p) return;
      p.x=Number.isFinite(msg.x)?Math.max(-145,Math.min(145,msg.x)):p.x;
      p.z=Number.isFinite(msg.z)?Math.max(-145,Math.min(145,msg.z)):p.z;
      p.rot=Number.isFinite(msg.rot)?msg.rot:p.rot;
      if(typeof msg.name==="string") p.name=msg.name.slice(0,16);
      return broadcast(room,{type:"players",players:publicPlayers(room)},ws);
    }
    if(msg.type==="leave"){ leave(ws); send(ws,{type:"left"}); }
  });
  ws.on("close",()=>leave(ws));
  ws.on("error",()=>leave(ws));
});
server.listen(PORT,"0.0.0.0",()=>console.log("Battle Royale server listening on "+PORT));
