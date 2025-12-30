# am-i-alive

![logo](public/favicon.svg)

A Survival Report (生存報告) site built on Cloudflare workers. [「Example site」](https://alive.fuyukis.uk/)

## Introduction

- The owner checks in once in a while to prove their survival; the public sees the time of the latest check-in.
- As the period of the owner's inactivity grows, more pre-set information is gradually revealed.
- Information can be revealed to the general public or restricted to specific users; a user can be created only by the owner.

## Project Setup

```sh
# Production config
cp wrangler.jsonc.example wrangler.jsonc
nano wrangler.jsonc # Edit custom domain, KV bindings and envvar ADMIN_USERNAME (owner account username)

# Local dev config
cp .dev.vars.example .dev.vars
nano .dev.vars # Edit envvar ADMIN_USERNAME (local owner account username)

# Frontend config
cp .env.example .env
nano .env # edit envvar VITE_SITE_OWNER (shown name on the page)

npm install
```

### Compile and Hot-Reload for Development (local KV namespace)

```sh
npm run dev
```

### Compile and Preview (with your online preview KV namespace):
```sh
npm run preview -- --remote
```

### Compile and Minify for Production

```sh
npm run build
```

### Deploy to Cloudflare workers

```sh
npm run deploy
```

### On the first run

Set up the admin account after your first time developing / deploying:
1. Visit your page with any browser,
2. open the browser console (`F12`),
3. run

```js
await (await fetch('/setup/init')).json()
```

4. then admin username and password will be displayed.
5. Login and change your password **immediately**!

## License

`AGPL-3.0-or-later` [GNU Affero General Public License v3.0 or later](LICENSE).

---

> ## Recommended IDE Setup
> 
> [VS Code](https://code.visualstudio.com/) + [Vue (Official)](https://marketplace.visualstudio.com/items?itemName=Vue.volar) (and disable Vetur).
> 
> ## Recommended Browser Setup
> 
> - Chromium-based browsers (Chrome, Edge, Brave, etc.):
>   - [Vue.js devtools](https://chromewebstore.google.com/detail/vuejs-devtools/nhdogjmejiglipccpnnnanhbledajbpd) 
>   - [Turn on Custom Object Formatter in Chrome DevTools](http://bit.ly/object-formatters)
> - Firefox:
>   - [Vue.js devtools](https://addons.mozilla.org/en-US/firefox/addon/vue-js-devtools/)
>   - [Turn on Custom Object Formatter in Firefox DevTools](https://fxdx.dev/firefox-devtools-custom-object-formatters/)
> 
> ## Customize configuration
> 
> See [Vite Configuration Reference](https://vite.dev/config/).
