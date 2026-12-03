import { createContext, useContext, useState, useEffect } from "react";

const STORAGE_DADOS_KEY = "sublime_dados_industria";
const STORAGE_FORNECEDORES_KEY = "sublime_fornecedores_industria";

const dadosIndustriaPadrao = {
  razaoSocial: "Sweet Sunset Indústria de Confeitaria LTDA",
  nomeFantasia: "Sweet Sunset",
  cnpj: "12.345.678/9000-90",
  inscricaoEstadual: "12.345.678/9000-90",
  inscricaoMunicipal: "12.345.678/9000-90",
  dataFundacao: "01/02/2021",
  telefone: "(11) 98765-4321",
  email: "Contato@SweetSunset.com.br",
  cep: "01234-567",
  rua: "Rua da Alegria",
  numero: "012",
  complemento: "-",
  bairro: "Bairro da Riqueza",
  cidade: "São Paulo",
  estado: "SP",
  endereco: "Rua da Alegria, 012 - Bairro da Riqueza, São Paulo - SP",
};

const fornecedoresPadrao = [
  {
    id: "f1",
    nome: "Distribuidora Açúcar & Cia",
    atraso: "12d",
    nota: "2.8",
    ultima: "10/06/2026",
  },
  {
    id: "f2",
    nome: "Embalagens Rápido",
    atraso: "8d",
    nota: "2.5",
    ultima: "11/06/2026",
  },
  {
    id: "f3",
    nome: "Laticínios Sul",
    atraso: "5d",
    nota: "3.2",
    ultima: "14/06/2026",
  },
];

function lerStorage(chave, fallback) {
  try {
    const raw = localStorage.getItem(chave);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

const IndustriaContext = createContext(null);

export function IndustriaProvider({ children }) {
  const [dadosIndustria, setDadosIndustria] = useState(() => ({
    ...dadosIndustriaPadrao,
    ...lerStorage(STORAGE_DADOS_KEY, {}),
  }));

  const [fornecedores, setFornecedores] = useState(() => {
    const salvo = lerStorage(STORAGE_FORNECEDORES_KEY, null);
    return Array.isArray(salvo) && salvo.length > 0 ? salvo : fornecedoresPadrao;
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_DADOS_KEY, JSON.stringify(dadosIndustria));
    } catch (err) {
      console.warn("Não foi possível salvar dados da indústria:", err);
    }
  }, [dadosIndustria]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_FORNECEDORES_KEY, JSON.stringify(fornecedores));
    } catch (err) {
      console.warn("Não foi possível salvar fornecedores:", err);
    }
  }, [fornecedores]);

  const atualizarDadosIndustria = (novosDados) => {
    setDadosIndustria((prev) => ({
      ...prev,
      ...novosDados,
    }));
  };

  const salvarFornecedor = (fornecedorData) => {
    setFornecedores((prev) => {
      if (fornecedorData.id) {
        const existe = prev.some((item) => item.id === fornecedorData.id);
        if (existe) {
          return prev.map((item) =>
            item.id === fornecedorData.id ? { ...item, ...fornecedorData } : item
          );
        }
      }
      return [
        ...prev,
        {
          ...fornecedorData,
          id: fornecedorData.id || `f-${Date.now()}`,
        },
      ];
    });
  };

  const removerFornecedor = (id) => {
    setFornecedores((prev) => prev.filter((item) => item.id !== id));
  };

  return (
    <IndustriaContext.Provider
      value={{
        dadosIndustria,
        atualizarDadosIndustria,
        fornecedores,
        setFornecedores,
        salvarFornecedor,
        removerFornecedor,
      }}
    >
      {children}
    </IndustriaContext.Provider>
  );
}

export function useIndustria() {
  const ctx = useContext(IndustriaContext);
  if (!ctx) {
    throw new Error("useIndustria deve ser usado dentro de IndustriaProvider");
  }
  return ctx;
}