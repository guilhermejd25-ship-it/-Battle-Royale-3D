# Battle Royale 3D

Protótipo de battle royale 3D para Android, com câmera em terceira pessoa e controles por toque.

## Cliente atual
- Cena 3D em Three.js dentro de Android WebView.
- Ilha expandida com quatro regiões sazonais: inverno, primavera, verão e outono.
- Vegetação temática, construções, terreno, água e elementos de cenário.
- Joystick virtual, câmera por arrasto, pulo e ação.
- Bots locais de protótipo.
- APK gerado por GitHub Actions.

## Multiplayer pela internet
O diretório `server/` contém um servidor WebSocket para criação de salas, entrada por código e sincronização inicial de posições. O arquivo `render.yaml` prepara uma implantação no Render.

Para partidas pela internet, ainda é necessário publicar o serviço e configurar no jogo o endereço `wss://...` fornecido pela hospedagem. O multiplayer UDP antigo não é multiplayer pela internet. A sincronização atual é um primeiro esqueleto: combate, vida, itens e estado da partida ainda precisam ser autoritativos no servidor.

## Gerar APK
No GitHub, abra **Actions**, selecione **Build Battle Royale 3D APK** e use **Run workflow**. Ao terminar, baixe o artefato `battle-royale-3d-apk`.

## Próximas etapas técnicas
1. Publicar e testar o servidor WebSocket.
2. Sincronizar combate, vida, itens e encerramento das partidas.
3. Melhorar modelos, animações, efeitos visuais e áudio.
4. Testar desempenho e compatibilidade em aparelhos Android.
