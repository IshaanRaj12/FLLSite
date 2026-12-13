// "Sign in with Google". There is no server: the name and picture are only used on screen,
// and each account gets its own progress in this browser.
(() => {
  const button = document.getElementById("account"), box = document.getElementById("signin");
  const body = box.querySelector("#signin-body");
  const user = JSON.parse(localStorage.getItem("user") || "null");

  if (user) {
    button.textContent = user.name.split(" ")[0];
    if (user.picture) {
      const img = new Image();
      img.referrerPolicy = "no-referrer"; img.alt = ""; img.src = user.picture;
      button.prepend(img);
    }
  }

  function signedIn({ credential }) {
    const part = credential.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const p = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(part), c => c.charCodeAt(0))));
    // The first time an account signs in here, it keeps the progress made so far as a guest.
    const prefix = `u:${p.sub}:`;
    if (!Object.keys(localStorage).some(k => k.startsWith(prefix))) {
      Object.keys(localStorage).filter(k => /^(done$|won$|play:)/.test(k))
        .forEach(k => localStorage.setItem(prefix + k, localStorage.getItem(k)));
    }
    localStorage.setItem("user", JSON.stringify({ sub: p.sub, name: p.given_name || p.name || "Coder", picture: p.picture }));
    location.reload();
  }

  function showGoogleButton() {
    google.accounts.id.initialize({ client_id: GOOGLE_CLIENT_ID, callback: signedIn });
    google.accounts.id.renderButton(body.querySelector("#gbutton"), { theme: "outline", size: "large", shape: "pill" });
  }

  function fill() {
    if (user) {
      body.innerHTML = `<p>You're signed in. Your progress is saved for this account on this computer.</p><button class="btn" id="signout">Sign out</button>`;
      body.querySelector("#signout").onclick = () => {
        localStorage.removeItem("user");
        window.google?.accounts.id.disableAutoSelect();
        location.reload();
      };
    } else if (location.protocol === "file:") {
      body.innerHTML = `<p>Google sign-in works once the site is online (or running on a local web server). It can't work from a file opened on your computer.</p>`;
    } else if (!GOOGLE_CLIENT_ID) {
      body.innerHTML = `<p>Google sign-in isn't set up yet. The site owner needs to add a client ID in <code>config.js</code>.</p>`;
    } else {
      body.innerHTML = `<p>Sign in to keep your own lessons and challenges.</p><div id="gbutton"></div>`;
      if (window.google?.accounts) return showGoogleButton();
      const s = document.createElement("script");
      s.src = "https://accounts.google.com/gsi/client";
      s.onload = showGoogleButton;
      s.onerror = () => body.textContent = "Couldn't reach Google. Check your internet connection and try again.";
      document.head.append(s);
    }
  }

  button.onclick = () => { fill(); box.showModal(); };
  box.querySelector("#signin-close").onclick = () => box.close();
})();
