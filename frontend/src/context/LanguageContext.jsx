import {
  createContext,
  useContext,
  useState,
  useEffect,
  useLayoutEffect,
} from "react";
import { translatePortugueseText } from "./translations.js";

const textNodeStates = new WeakMap();
const attributeStates = new WeakMap();

function localizeTextNode(node, idioma) {
  const currentValue = node.nodeValue ?? "";
  let state = textNodeStates.get(node);

  if (!state) {
    state = { source: currentValue, lastValue: currentValue };
    textNodeStates.set(node, state);
  } else if (currentValue !== state.lastValue) {
    state.source = currentValue;
  }

  const nextValue =
    idioma === "en-US" ? translatePortugueseText(state.source) : state.source;
  state.lastValue = nextValue;

  if (currentValue !== nextValue) {
    node.nodeValue = nextValue;
  }
}

function localizeAttribute(element, attribute, idioma) {
  const currentValue = element.getAttribute(attribute);
  if (currentValue === null) return;

  let states = attributeStates.get(element);
  if (!states) {
    states = new Map();
    attributeStates.set(element, states);
  }

  let state = states.get(attribute);
  if (!state) {
    state = { source: currentValue, lastValue: currentValue };
    states.set(attribute, state);
  } else if (currentValue !== state.lastValue) {
    state.source = currentValue;
  }

  const nextValue =
    idioma === "en-US"
      ? translatePortugueseText(state.source)
      : state.source;
  state.lastValue = nextValue;

  if (currentValue !== nextValue) {
    element.setAttribute(attribute, nextValue);
  }
}

function localizeSubtree(root, idioma) {
  const processElement = (element) => {
    for (const attribute of ["placeholder", "title", "aria-label", "alt"]) {
      localizeAttribute(element, attribute, idioma);
    }
  };

  if (root.nodeType === Node.TEXT_NODE) {
    if (!root.parentElement?.closest("script, style, noscript")) {
      localizeTextNode(root, idioma);
    }
    return;
  }

  if (root.nodeType !== Node.ELEMENT_NODE) return;

  processElement(root);
  const elements = root.querySelectorAll("*");
  elements.forEach(processElement);

  const walker = document.createTreeWalker(
    root,
    NodeFilter.SHOW_TEXT,
    {
      acceptNode: (node) =>
        node.parentElement?.closest("script, style, noscript")
          ? NodeFilter.FILTER_REJECT
          : NodeFilter.FILTER_ACCEPT,
    },
  );

  while (walker.nextNode()) {
    localizeTextNode(walker.currentNode, idioma);
  }
}

const traducoes = {
  "pt-BR": {
    // Sidebar e navegação global
    visaoGeral: "Visão Geral",
    pedidos: "Pedidos",
    estoque: "Estoque",
    produtos: "Produtos",
    producao: "Produção",
    fluxoCaixa: "Fluxo de Caixa",
    calendario: "Calendário",
    alertas: "Alertas",
    configuracoes: "Configurações",
    minhaConta: "Minha Conta",
    sair: "Sair",

    // Página Sistema (sistemaConfig.jsx)
    sistema: "Sistema",
    voltar: "Voltar",
    idiomaEFormato: "Idioma e Formato",
    idiomaEFormatoDesc: "Idioma do sistema, formato de datas e localização...",
    backupAutomatico: "Backup Automático",
    backupAutomaticoDesc: "Frequência, horários, histórico e backup manual...",
    aparenciaECores: "Aparência e Cores",
    aparenciaECoresDesc: "Temas, paleta de cores e preferências visuais...",

    // Modal Idioma e Formato
    idiomaDoSistema: "Idioma do sistema:",
    formatoDaData: "Formato da data:",
    cancelar: "Cancelar",
    salvarAlteracoes: "Salvar alterações",

    // Modal Backup Automático
    frequenciaBackupLabel: "Frequência do backup automático:",
    diario: "Diário",
    semanal: "Semanal",
    mensal: "Mensal",
    horarioBackupLabel: "Horário do backup automático:",
    ultimoBackup: "Último backup: 25/05/2026 às 02:08",
    realizarAgora: "Realizar agora",
    backupSucesso: "Backup realizado com sucesso!",

    // Modal Aparência e Cores
    selecionarTemaDesc: "Selecione a combinação de cores utilizada pelo sistema (Tema atual:",
    temaClaro: "Claro",
    temaRosa: "Rosa",
    temaVinho: "Vinho",
    temaEscuro: "Escuro",
  },
  "en-US": {
    // Sidebar e navegação global
    visaoGeral: "Overview",
    pedidos: "Orders",
    estoque: "Inventory",
    produtos: "Products",
    producao: "Production",
    fluxoCaixa: "Cash Flow",
    calendario: "Calendar",
    alertas: "Alerts",
    configuracoes: "Settings",
    minhaConta: "My Account",
    sair: "Logout",

    // Página Sistema (sistemaConfig.jsx)
    sistema: "System",
    voltar: "Back",
    idiomaEFormato: "Language and Format",
    idiomaEFormatoDesc: "System language, date format, and localization...",
    backupAutomatico: "Automatic Backup",
    backupAutomaticoDesc: "Frequency, schedules, history, and manual backup...",
    aparenciaECores: "Appearance and Colors",
    aparenciaECoresDesc: "Themes, color palette, and visual preferences...",

    // Modal Idioma e Formato
    idiomaDoSistema: "System language:",
    formatoDaData: "Date format:",
    cancelar: "Cancel",
    salvarAlteracoes: "Save changes",

    // Modal Backup Automático
    frequenciaBackupLabel: "Automatic backup frequency:",
    diario: "Daily",
    semanal: "Weekly",
    mensal: "Monthly",
    horarioBackupLabel: "Automatic backup time:",
    ultimoBackup: "Last backup: 05/25/2026 at 02:08",
    realizarAgora: "Run now",
    backupSucesso: "Backup completed successfully!",

    // Modal Aparência e Cores
    selecionarTemaDesc: "Select the color combination used by the system (Current theme:",
    temaClaro: "Light",
    temaRosa: "Pink",
    temaVinho: "Wine",
    temaEscuro: "Dark",
  },
};

const LanguageContext = createContext();

export function LanguageProvider({ children }) {
  const [idioma, setIdioma] = useState(() => {
    return localStorage.getItem("sublime_idioma") || "pt-BR";
  });

  const [formatoData, setFormatoData] = useState(() => {
    return localStorage.getItem("sublime_formato_data") || "DD/MM/AAAA";
  });

  useEffect(() => {
    localStorage.setItem("sublime_idioma", idioma);
    document.documentElement.lang = idioma;
  }, [idioma]);

  // Alert dialogs are outside the DOM, so translate them while English is active.
  useEffect(() => {
    if (idioma !== "en-US") return undefined;

    const alertOriginal = window.alert;
    window.alert = (message) =>
      alertOriginal.call(window, translatePortugueseText(String(message)));

    return () => {
      window.alert = alertOriginal;
    };
  }, [idioma]);

  // Existing screens contain literal Portuguese, so localize their DOM centrally.
  useLayoutEffect(() => {
    const root = document.body;
    if (!root) return undefined;

    const observer = new MutationObserver((mutations) => {
      mutations.forEach((mutation) => {
        if (mutation.type === "characterData") {
          localizeTextNode(mutation.target, idioma);
        } else if (mutation.type === "attributes") {
          localizeAttribute(mutation.target, mutation.attributeName, idioma);
        } else {
          mutation.addedNodes.forEach((node) => localizeSubtree(node, idioma));
        }
      });
    });

    observer.observe(root, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["placeholder", "title", "aria-label", "alt"],
    });
    localizeSubtree(root, idioma);

    return () => observer.disconnect();
  }, [idioma]);

  useEffect(() => {
    localStorage.setItem("sublime_formato_data", formatoData);
  }, [formatoData]);

  const t = (chave) => {
    return (
      traducoes[idioma]?.[chave] ||
      (idioma === "en-US" ? translatePortugueseText(chave) : null) ||
      traducoes["pt-BR"][chave] ||
      chave
    );
  };

  return (
    <LanguageContext.Provider
      value={{ idioma, setIdioma, formatoData, setFormatoData, t }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

// The provider and its hook share this context module intentionally.
// eslint-disable-next-line react-refresh/only-export-components
export function useLanguage() {
  return useContext(LanguageContext);
}