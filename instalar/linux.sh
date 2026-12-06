#!/usr/bin/env bash
# Instala (ou atualiza) o planner como serviço do usuário no Linux: sobe sozinho ao entrar na sessão.
# Rode da pasta do projeto:  ./instalar/linux.sh
# Depois: http://localhost:8090  (a 8080 fica livre para rodar pelo IntelliJ enquanto programa).
set -euo pipefail

PORTA=8090
DESTINO="$HOME/.local/share/planner"
UNIDADE="$HOME/.config/systemd/user/planner.service"
JAVA="$(command -v java)" || { echo "Java não encontrado no PATH (precisa do 21 ou mais novo)."; exit 1; }

cd "$(dirname "$0")/.."
echo "Gerando o .jar (os testes já rodam no dia a dia, aqui são pulados)..."
./mvnw -q -DskipTests package
mkdir -p "$DESTINO" "$(dirname "$UNIDADE")"
cp target/planner-*.jar "$DESTINO/planner.jar"

# Restart: se o MariaDB ainda não subiu no boot, o planner tenta de novo a cada 10 s.
cat > "$UNIDADE" <<UNIT
[Unit]
Description=Planner de Estudos (http://localhost:$PORTA)

[Service]
ExecStart=$JAVA -jar $DESTINO/planner.jar --server.port=$PORTA
Restart=on-failure
RestartSec=10

[Install]
WantedBy=default.target
UNIT

systemctl --user daemon-reload
systemctl --user enable planner.service >/dev/null
systemctl --user restart planner.service
echo "Pronto: o planner sobe sozinho ao entrar na sessão, em http://localhost:$PORTA"
echo "Ver o log:  journalctl --user -u planner -f     Parar:  systemctl --user stop planner"
