import projectConfig from "../../../../project.config.json";

const PRODUCT_NAME = projectConfig.product.name;

export const translations = {
  en: {
    lang: "en",
    title: `${PRODUCT_NAME} — Start with clarity`,
    description:
      "Search the web and your bookmarks from a new tab. Open bookmark folders and drag bookmarks to reorder them.",
    shareImageAlt: `${PRODUCT_NAME} browser new-tab page`,
    homeLabel: `${PRODUCT_NAME} home`,
    navLabel: "Main navigation",
    nav: {
      features: "Features",
      demo: "Live Demo",
      download: "Get the extension",
      privacy: "Privacy",
    },
    hero: {
      line1: "Open a new tab,",
      line2: "Start with clarity.",
      description: `${PRODUCT_NAME} uses your browser bookmarks as site shortcuts. Browse folders, search the web and your bookmarks, and organize them from the new-tab page.`,
      try: "Try it out",
      browserCta: {
        chrome: "Add to Chrome",
        edge: "Get from Edge Add-ons",
        choose: "Choose your browser",
        pending: "No installation link is available for this browser yet.",
      },
      benefits: ["Web search", "Bookmark folders", "Drag and drop"],
    },
    demo: {
      label: "DEMO",
      iframeTitle: `Interactive ${PRODUCT_NAME} demo`,
      tabTitle: "New Tab",
    },
    features: {
      label: "SITE SHORTCUTS",
      title1: "Open your",
      title2: "saved sites.",
      description: `${PRODUCT_NAME} displays site shortcuts from your browser bookmarks. Open folders, add or edit bookmarks, and drag items to reorder them.`,
      link: "Get the extension",
      search: {
        label: "SEARCH",
        title: "Search the web and your bookmarks.",
        description:
          "Type in the search box to search the web with your browser’s default search engine or find a matching bookmark. You can also choose another search engine. The web demo defaults to Google and also supports switching search engines.",
        points: [
          "Search the web and your bookmarks together",
          "Use browser default or switch search engines",
          "See suggestions as you type",
        ],
        imageAlt: "Search suggestions for the web and browser bookmarks",
        preview: {
          query: "b",
          engineHost: "bing.com",
          searchAction: "Search with Bing",
          groupLabel: "Bookmarks",
          bookmarks: [
            { name: "Bookmarks", host: "bookmarks.local", tone: "orange" },
            { name: "Blog", host: "blog.local", tone: "teal" },
            { name: "Behance", host: "behance.net", tone: "purple" },
          ],
        },
      },
      items: [
        [
          "Site shortcuts",
          "Use your browser bookmarks as shortcuts on the new-tab page.",
        ],
        [
          "Bookmark folders",
          "Browse folders and move or reorder items with drag and drop.",
        ],
        [
          "Web and bookmark search",
          "Search the web and your bookmarks from the same search box.",
        ],
      ],
    },
    download: {
      label: "GET THE EXTENSION",
      title1: "Start your next new tab",
      title2: `with ${PRODUCT_NAME}.`,
      description: "Choose your browser and install the extension.",
      storeLabel: "Available for",
    },
    footerTagline: "A browser extension for your new tab page.",
  },
  es: {
    lang: "es",
    title: `${PRODUCT_NAME} — Todo a mano en cada pestaña`,
    description:
      "Busca en la web y en tus marcadores desde una nueva pestaña. Abre carpetas y arrastra los marcadores para ordenarlos.",
    shareImageAlt: `Nueva pestaña del navegador con ${PRODUCT_NAME}`,
    homeLabel: `Inicio de ${PRODUCT_NAME}`,
    navLabel: "Navegación principal",
    nav: {
      features: "Funciones",
      demo: "Demo",
      download: "Instalar",
      privacy: "Privacidad",
    },
    hero: {
      line1: "Nueva pestaña,",
      line2: "todo a mano.",
      description: `${PRODUCT_NAME} convierte tus marcadores en accesos directos. Explora carpetas, busca en la web y en tus marcadores y organízalos sin salir de la nueva pestaña.`,
      try: "Probar ahora",
      browserCta: {
        chrome: "Añadir a Chrome",
        edge: "Obtener en Edge Add-ons",
        choose: "Elige tu navegador",
        pending: "Aún no hay un enlace de instalación para este navegador.",
      },
      benefits: [
        "Búsqueda web",
        "Carpetas de marcadores",
        "Arrastrar y soltar",
      ],
    },
    demo: {
      label: "DEMO",
      iframeTitle: `Demo interactiva de ${PRODUCT_NAME}`,
      tabTitle: "Nueva pestaña",
    },
    features: {
      label: "ACCESOS DIRECTOS",
      title1: "Abre tus",
      title2: "sitios guardados.",
      description: `${PRODUCT_NAME} muestra tus marcadores como accesos directos. Abre carpetas, añade o edita marcadores y arrástralos para cambiar su orden.`,
      link: "Instalar la extensión",
      search: {
        label: "BÚSQUEDA",
        title: "Busca en la web y en tus marcadores.",
        description:
          "Escribe en el cuadro de búsqueda para encontrar un marcador o buscar en la web con el buscador predeterminado del navegador. Puedes elegir otro buscador en cualquier momento. La demo web usa Google de forma predeterminada y también permite cambiar de buscador.",
        points: [
          "Busca a la vez en la web y en tus marcadores",
          "Usa el buscador predeterminado o elige otro",
          "Recibe sugerencias mientras escribes",
        ],
        imageAlt:
          "Sugerencias de búsqueda en la web y en los marcadores del navegador",
        preview: {
          query: "b",
          engineHost: "bing.com",
          searchAction: "Buscar con Bing",
          groupLabel: "Marcadores",
          bookmarks: [
            { name: "Biblioteca", host: "biblioteca.local", tone: "orange" },
            { name: "Blog", host: "blog.local", tone: "teal" },
            { name: "Behance", host: "behance.net", tone: "purple" },
          ],
        },
      },
      items: [
        [
          "Accesos directos",
          "Usa los marcadores del navegador como accesos directos en cada nueva pestaña.",
        ],
        [
          "Carpetas de marcadores",
          "Explora carpetas y arrastra los elementos para moverlos o reordenarlos.",
        ],
        [
          "Búsqueda web y de marcadores",
          "Busca en la web y en tus marcadores desde el mismo cuadro de búsqueda.",
        ],
      ],
    },
    download: {
      label: "INSTALAR LA EXTENSIÓN",
      title1: "Abre tu próxima pestaña",
      title2: `con ${PRODUCT_NAME}.`,
      description: "Elige tu navegador e instala la extensión.",
      storeLabel: "Disponible para",
    },
    footerTagline:
      "Una extensión para la página de nueva pestaña del navegador.",
  },
  zh: {
    lang: "zh-CN",
    title: `${PRODUCT_NAME} — 简单又顺手的新标签页`,
    description:
      "在新标签页搜索网页和浏览器书签，打开书签文件夹，拖动书签调整顺序。",
    shareImageAlt: `${PRODUCT_NAME} 浏览器新标签页`,
    homeLabel: `${PRODUCT_NAME} 主页`,
    navLabel: "主导航",
    nav: {
      features: "功能",
      demo: "在线体验",
      download: "获取扩展",
      privacy: "隐私政策",
    },
    hero: {
      line1: "打开新标签，",
      line2: "简单又顺手。",
      description:
        "新标签页会显示你的浏览器书签。你可以搜索书签、打开文件夹，也可以拖动书签调整顺序。",
      try: "先体验一下",
      browserCta: {
        chrome: "添加到 Chrome",
        edge: "添加到 Edge",
        choose: "选择你的浏览器",
        pending: "该浏览器暂未提供安装链接。",
      },
      benefits: ["网页搜索", "书签文件夹", "拖拽整理"],
    },
    demo: {
      label: "功能演示",
      iframeTitle: `${PRODUCT_NAME} 可交互产品演示`,
      tabTitle: "新标签页",
    },
    features: {
      label: "网站快捷入口",
      title1: "打开你的",
      title2: "常用网站。",
      description: `${PRODUCT_NAME} 显示来自浏览器书签的网站快捷入口。你可以打开文件夹、新增或编辑书签，也可以拖拽调整顺序。`,
      link: "获取扩展",
      search: {
        label: "搜索",
        title: "搜索网页和浏览器书签。",
        description:
          "在搜索框中输入内容，可以使用浏览器默认搜索引擎搜索网页，或查找匹配的书签，也可以主动切换其他搜索引擎。网页版演示默认使用 Google，也支持切换搜索引擎。",
        points: [
          "同时搜索网页和浏览器书签",
          "默认跟随浏览器，也可切换搜索引擎",
          "输入内容时显示搜索建议",
        ],
        imageAlt: "网页和浏览器书签的搜索建议",
        preview: {
          query: "b",
          engineHost: "bing.com",
          searchAction: "使用 Bing 搜索",
          groupLabel: "浏览器书签",
          bookmarks: [
            { name: "书签", host: "bookmarks.local", tone: "orange" },
            { name: "博客", host: "blog.local", tone: "teal" },
            { name: "Behance", host: "behance.net", tone: "purple" },
          ],
        },
      },
      items: [
        ["网站快捷入口", "使用浏览器书签作为新标签页中的网站快捷入口。"],
        ["书签文件夹", "浏览文件夹，并通过拖拽移动或调整项目顺序。"],
        ["网页与书签搜索", "在同一个搜索框中搜索网页和浏览器书签。"],
      ],
    },
    download: {
      label: "获取扩展",
      title1: "从下一次打开新标签页",
      title2: `开始使用 ${PRODUCT_NAME}。`,
      description: "选择你的浏览器并安装扩展。",
      storeLabel: "适用于",
    },
    footerTagline: "一个浏览器新标签页扩展",
  },
} as const;
