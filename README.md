# Organiza AI — código-fonte completo

App mobile (Android) de organização financeira pessoal, **offline-first**: todos os dados ficam no
próprio celular (SQLite). Não há login nem servidor obrigatório.

## Estrutura

```
organiza-ai/
├── frontend/                 App Expo (React Native) — É O APLICATIVO
│   ├── app/                  Telas (expo-router: abas Início, Calendário, Lançamentos, Relatórios, Mais; Dívidas, Lançamento, Dívida)
│   ├── src/                  Componentes, banco local (src/db), hooks, tema, utilitários
│   ├── assets/               Ícones, splash, fontes (Plus Jakarta Sans)
│   ├── app.json              Configuração Expo (nome, ícone, package Android, plugins, permissões)
│   ├── package.json / yarn.lock
│   ├── tsconfig.json, metro.config.js, eslint.config.js
│   └── .env.example
├── backend/                  API FastAPI + MongoDB (modelo básico; o app NÃO depende dele)
│   ├── server.py
│   ├── requirements.txt
│   └── .env.example
├── .github/workflows/android-apk.yml   Gera o APK automaticamente no GitHub Actions
└── design_guidelines.json    Guia visual (cores, tipografia, espaçamentos)
```

- **Identificador Android:** `com.emergent.orgaiza.pqq7y9` (em `frontend/app.json`). Mantenha-o se quiser
  instalar por cima de versões anteriores.
- **Pasta `android/`:** não existe no projeto (padrão Expo). Ela é gerada pelo comando `expo prebuild`.
- **Dados:** no celular usa `expo-sqlite`; na prévia web usa `sql.js` salvo no `localStorage`.

## Requisitos

- Node.js 20 ou 22 e Yarn 1 (`npm i -g yarn`)
- Para gerar APK localmente: JDK 17 e Android Studio (Android SDK)
- Opcional (backend): Python 3.11 e MongoDB

## 1. Instalar e executar o app

```bash
cd frontend
cp .env.example .env        # opcional; o app funciona sem backend
yarn install
npx expo start              # escaneie o QR code com o app Expo Go no Android
# ou: npx expo start --web  (prévia no navegador)
```

Observação: lembretes de vencimento (notificações locais) só funcionam no APK instalado,
não no Expo Go nem no navegador.

## 2. Gerar o APK fora da Emergent

### Opção A — no seu computador (Android Studio instalado)

```bash
cd frontend
yarn install
npx expo prebuild --platform android
cd android
./gradlew assembleRelease          # no Windows: gradlew.bat assembleRelease
```

O APK fica em `frontend/android/app/build/outputs/apk/release/app-release.apk`.
Ele é assinado com a chave de teste (debug): instala normalmente no celular, mas não serve
para a Google Play. Para publicar na loja, crie sua própria keystore
(https://reactnative.dev/docs/signed-apk-android).

### Opção B — GitHub Actions (sem instalar nada)

1. Envie esta pasta para um repositório no GitHub (branch `main`).
2. O workflow `.github/workflows/android-apk.yml` roda sozinho a cada push (ou em
   Actions → "Build Android APK" → Run workflow).
3. Ao terminar (~15–25 min), abra a execução e baixe o artefato **organiza-ai-apk** (zip com o `.apk`).

### Opção C — EAS Build (Expo)

```bash
npm i -g eas-cli
cd frontend
eas login
eas build:configure
eas build -p android --profile preview   # configure "buildType": "apk" no perfil preview do eas.json
```

## 3. Instalar no celular

Copie o `.apk` para o Android, abra o arquivo e permita "instalar apps de fontes desconhecidas".

## 4. Backend (opcional)

O app atual não chama o backend. Se quiser usá-lo em evoluções futuras:

```bash
cd backend
cp .env.example .env              # preencha MONGO_URL e DB_NAME
python -m venv .venv && source .venv/bin/activate
pip install fastapi uvicorn motor pymongo python-dotenv pydantic
# (ou pip install -r requirements.txt — o pacote "emergentintegrations" desse arquivo
#  é específico da Emergent e pode ser removido da lista se a instalação falhar)
uvicorn server:app --reload --port 8001
```

Para o app chamar o backend, defina `EXPO_PUBLIC_BACKEND_URL` em `frontend/.env`.

## Segurança

Nenhum arquivo `.env`, senha, token ou credencial foi incluído. Use os arquivos `.env.example`
como modelo e nunca envie seus `.env` reais para repositórios públicos.
