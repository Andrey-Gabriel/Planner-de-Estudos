# Instalar o planner numa máquina

Cada máquina tem o seu próprio banco. Para levar os dados de uma para a outra, use **Ajustes → Baixar backup** numa e **Restaurar de um arquivo** na outra. Restaurar **apaga** os dados da máquina de destino e põe os do arquivo no lugar. Por isso, sempre restaure na máquina que está **desatualizada**.

O app instalado roda na porta **8090**. A 8080 fica livre para rodar pelo IntelliJ enquanto você programa (os dois usam o mesmo banco).

## Linux (CachyOS)

1. MariaDB rodando e iniciando com o sistema: `sudo systemctl enable --now mariadb`
2. Criar o banco (só na primeira vez): `sudo mariadb < db/criar-bancos.sql`
3. Instalar: `./instalar/linux.sh`

## Windows 11

1. Java e MariaDB (no PowerShell):
   ```
   winget install EclipseAdoptium.Temurin.21.JDK
   winget install MariaDB.Server
   ```
   O instalador do MariaDB pede uma senha de root: guarde-a. Feche e abra o PowerShell para o `java` entrar no PATH.
2. Criar o banco (só na primeira vez), com a senha de root:
   ```
   Get-Content db\criar-bancos.sql | & "C:\Program Files\MariaDB 11.4\bin\mariadb.exe" -u root -p
   ```
   (ajuste a versão na pasta, se for outra)
3. Instalar: `powershell -ExecutionPolicy Bypass -File instalar\windows.ps1`

## Depois de instalar

- Abra `http://localhost:8090` no Chrome, no Edge ou no Brave e clique no ícone de **instalar** na barra de endereço. O planner vira um app com janela e atalho próprios.
- Para **atualizar** depois de mudar o código, rode o instalador de novo: ele gera o `.jar`, troca a versão e reinicia.
