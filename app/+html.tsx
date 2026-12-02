import { ScrollViewStyleReset } from 'expo-router/html';
import React from 'react';

export default function Root({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, shrink-to-fit=no"
        />

        {/* Reset scroll pour ScrollView sur web */}
        <ScrollViewStyleReset />

        {/* CSS global */}
        <style dangerouslySetInnerHTML={{ __html: globalStyles }} />
      </head>
      <body>{children}</body>
    </html>
  );
}

const globalStyles = `
*, *::before, *::after {
  box-sizing: border-box;
}

html {
  margin: 0;
  padding: 0;
  width: 100%;
  height: 100%;
  min-height: 100vh;
  background-color: #000; /* Toujours noir sur les bords (desktop) */
  overflow-x: hidden;
}

body {
  margin: 0;
  padding: 0;
  width: 100%;
  min-height: 100vh;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
}

#root {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  max-width: 100%;
}

/* Mobile : le body prend tout l'écran avec le thème du système */
@media (max-width: 900px) {
  body {
    background-color: #fff;
  }
  @media (prefers-color-scheme: dark) {
    body {
      background-color: #000;
    }
  }
}

/* Desktop : contenu centré avec fond adapté, bords noirs */
@media (min-width: 901px) {
  body {
    background-color: #000; /* Bords toujours noirs */
    display: flex;
    justify-content: center;
  }

  #root {
    width: 100%;
    max-width: 900px;
    background-color: #fff; /* Contenu avec thème */
    box-shadow: 0 0 50px rgba(0,0,0,0.5);
  }

  @media (prefers-color-scheme: dark) {
    #root {
      background-color: #000;
      box-shadow: 0 0 50px rgba(255,255,255,0.05);
    }
  }
}
`;
