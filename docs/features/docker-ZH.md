# 功能：Docker

> 語言：中文（香港書面語）| [English](./docker.md)

## 用途

在此主機提供一級 **Docker Engine** 與**受管 Docker Compose** 控制平面：安裝套件、啟動／停止 `docker.service`、管理容器、映像、Volume、網絡、Compose YAML + `.env` 堆疊、磁碟用量與清理，以及安全的 `daemon.json` 子集。產品定位與 Nginx 及 Apache 對等。

區塊鏈驗證節點（`/validators`）以 `yskval-*` Compose 專案形式執行；主機尚未安裝 Docker 時會引導至此頁安裝。

**非目標：** Kubernetes、Docker Swarm、`docker build`、任意互動式 `docker exec` shell、特權容器或 Docker Hub 帳戶登入。

## 面板

| 項目 | 值 |
|------|--------|
| 路由 | `/docker` |
| 導航鍵 | `docker`（分區 `containers`） |
| 分頁 | 概覽 · 容器 · 映像 · Compose（受管 YAML + `.env` 編輯器與日誌）· Volume · 網絡 · 清理 · 設定 · 關於 |
| 能力 | `docker.read` · `docker.manage` · `docker.wipe` |
| 安裝來源 | 透過軟件目錄安裝 Ubuntu `docker.io` + `docker-compose-v2`（絕不使用 `curl get.docker.com`） |

## 能力對照表

| 面板操作 | CLI | 風險 | 備註 |
|----------|-----|------|------|
| 引擎狀態／磁碟／組態 | `ysk-server docker status\|df\|daemon --json` | read | 回報引擎狀態、`docker system df` 及 `daemon.json` |
| 列表／詳情／容器日誌 | `ysk-server docker ps [--running]`／`docker inspect --id ID`／`docker logs --id ID [--tail 200]` | read | 檢視容器清冊、原始 inspect 資料與日誌尾部 |
| 建立並啟動容器 | `ysk-server docker run --image IMG [--name N] [-p 127.0.0.1:8080:80] [-e K=V] [-v vol:/data] [--restart …] [--network …] --execute` | write-host | 強制執行綁定埠與掛載路徑安全檢查 |
| 容器啟停移除與預設診斷 | `ysk-server docker start\|stop\|restart\|rm --id ID --execute`／`docker exec --id ID --preset version\|hostname\|help --execute` | write-host | `exec` 僅允許嚴格列舉的唯讀診斷預設項 |
| 映像拉取／列表／刪除 | `ysk-server docker pull --image IMG --execute`／`docker images [ls\|rm --id IMG]`／`docker rmi IMG --execute` | read / write-host | `pull` 與 `images rm`／`rmi` 均需啟用 execute |
| Volume 與網絡管理 | `ysk-server docker volumes ls\|create\|rm [--name N] [--execute]`／`docker networks ls\|create\|rm [--name N] [--execute]` | read / write-host | 安全管理受管 Volume 與橋接網絡 |
| 受管 Compose 堆疊 | `ysk-server docker compose ls\|up\|down\|logs\|rm --project STACK [--execute] --json` | read / write-host | 堆疊存放於 `<dataDir>/compose/<stack>/`（`0600`） |
| 磁碟清理與引擎啟停 | `ysk-server docker prune [--images\|--volumes\|--system] [--confirm PRUNE] --execute`／`docker engine start\|stop\|restart --execute` | write-host | 清理 Volume 或全系統須附 `--confirm PRUNE` 與 `docker.wipe` |

## CLI

```bash
ysk-server docker status --json
ysk-server docker ps --json
ysk-server docker images --json
ysk-server docker compose ls --json
YSK_EXECUTE=1 ysk-server docker pull --image nginx:1.27-alpine --execute --json
YSK_EXECUTE=1 ysk-server docker run --image alpine:3.20 --name demo --execute --json
YSK_EXECUTE=1 ysk-server docker restart --id demo --execute --json
YSK_EXECUTE=1 ysk-server docker rm --id demo --execute --json
YSK_EXECUTE=1 ysk-server docker rmi alpine:3.20 --execute --json
YSK_EXECUTE=1 ysk-server docker compose up --project my-app --execute --json
ysk-server docker compose logs --project my-app --json
YSK_EXECUTE=1 ysk-server docker compose down --project my-app --execute --json
YSK_EXECUTE=1 ysk-server docker compose rm --project yskval-eth-hoodi-1 --execute --json
YSK_EXECUTE=1 ysk-server docker engine start --execute --json
```

變更命令預設為試跑模式（阻擋時回傳退出碼 `3`）。實際變更主機必須同時設定 `YSK_EXECUTE=1` 與 `--execute`。面板受管 Compose 堆疊存放於 `/var/lib/ysk-server/compose/<stack>/`（`docker-compose.yml` 與 `.env` 均以 `0600` 權限寫入，對應 `POST /api/v1/docker/compose/save|up|down` 及 `GET /api/v1/docker/compose/logs`）。

## 安全

- 容器發佈埠預設僅綁定本機 `127.0.0.1`，除非明確指定對外公開。
- 單一容器 `docker run` 與受管 Compose YAML 均強制執行靜態安全攔截：禁止 `--privileged`／`privileged: true`、禁止 `network_mode: host` 與 `pid: host`、禁止高危 Linux Capabilities（如 `CAP_SYS_ADMIN`），並禁止掛載 `/`、`/etc`、`/root`、`/proc`、`/sys` 或 `/var/run/docker.sock`。
- 受管堆疊名稱經嚴格格式驗證，防止路徑穿越至 `/var/lib/ysk-server/compose/<stack>/` 以外目錄。
- 清理 Volume 與全系統清理必須提供 `confirm=PRUNE` 並具備 `docker.wipe` 權限。
- 停止 `docker.service` 會停止主機上所有運行中的容器（包括 `yskval-*` 驗證節點堆疊）。

## 相關

- [區塊鏈驗證節點](./validators-ZH.md)
- [系統與主機](./system-host-ZH.md)
- [CLI 參考](../cli/reference-ZH.md)
