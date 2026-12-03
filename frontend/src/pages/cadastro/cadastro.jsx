import { useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import "./cadastro.css";
import { autenticarConta } from "../../services/api.js";
import Input from "../../componentes/Input/Input.jsx";
import Button from "../../componentes/Button/Button.jsx";
import Select from "../../componentes/Select/Select.jsx";
import logoIcone from "../../../img/logo-icone.png";
import logoTexto from "../../../img/logo-texto.png";
import fraseLogin from "../../../img/frase-login.png";

function Cadastro() {
  const navigate = useNavigate();

  const [nome, setNome] = useState("");
  const [telefone, setTelefone] = useState("");
  const [email, setEmail] = useState("");
  const [cargo, setCargo] = useState("");
  const [erro, setErro] = useState("");

  const [senha, setSenha] = useState("");
  const [tipo, setTipo] = useState("");
  const [fabrica, setFabrica] = useState("");
  const [senhaFabrica, setSenhaFabrica] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const enviando = useRef(false);
  const criar = tipo === "Cadastrar nova fábrica";

  const cadastrarUsuario = async (e) => {
    e.preventDefault();
    if (enviando.current) return;
    if (!nome.trim() || !telefone.trim() || !email.trim() || !senha || !tipo || !fabrica.trim() || !senhaFabrica || (!criar && !cargo)) {
      setErro("Preencha todos os campos para concluir o cadastro.");
      return;
    }
    if (senha.length < 8 || (criar && senhaFabrica.length < 8)) {
      setErro("A senha pessoal e a senha de uma nova fábrica devem ter pelo menos 8 caracteres.");
      return;
    }
    enviando.current = true;
    setOcupado(true);
    setErro("");
    try {
      await autenticarConta("cadastro", {
        nome_usuario: nome.trim(), telefone_usuario: telefone.replace(/[^0-9+]/g, ""),
        email_usuario: email.trim(), senha_usuario: senha,
        tipo_cadastro: criar ? "criar" : "ingressar", nome_fabrica: fabrica.trim(),
        senha_fabrica: senhaFabrica, cargo_usuario: criar ? "Gerente" : cargo
      });
      navigate("/visaogeral", { replace: true });
    } catch (error) { setErro(error.message); }
    finally { enviando.current = false; setOcupado(false); }
  };

  return (
    <div className="tudoCadastro">
      {/* METADE ESQUERDA: apresentação da marca Sublime */}
      <div className="metadeBonita">
        <div className="topoMarca">
          <img src={logoIcone} alt="Ícone Sublime" className="iconeMarca" />
          <div className="textoMarca">
            <img src={logoTexto} alt="Sublime" className="palavraMarca" />
            <p className="industriaB2B">Indústria B2B</p>
          </div>
        </div>

        <div className="meioMarca">
          <img
            src={fraseLogin}
            alt="Sublime - A receita para uma gestão mais doce"
            className="fraseMarca"
          />
          <p className="descricaoMarca">
            Gestão completa para indústrias de confeitaria: estoque de insumos, receitas, produção, pedidos B2B e financeiro: integrados em tempo real.
          </p>
        </div>

        <p className="direitosAutorais">© 2026 Sublime</p>
      </div>

      {/* METADE DIREITA: formulário de cadastro */}
      <div className="metadePratica">
        <div className="conteudoPratico">
          <h1 className="tituloCadastro">Cadastre-se</h1>

          <form className="formCadastro" onSubmit={cadastrarUsuario}>
            {erro && <p className="mensagemErroCadastro">{erro}</p>}

            {/* Campo de nome */}
            <div className="campoCadastro">
              <label htmlFor="inputNome" className="labelCampo">
                Nome completo:
              </label>

              <div className="inputComIcone">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="24"
                  height="24"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#870B22"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <circle cx="12" cy="8" r="5" />
                  <path d="M20 21a8 8 0 0 0-16 0" />
                </svg>

                <Input
                  id="inputNome"
                  placeholder="Digite seu nome completo"
                  type="text"
                  value={nome}
                  onChange={(e) => {
                    setNome(e.target.value);
                    if (erro) setErro("");
                  }}
                />
              </div>
            </div>

            {/* Campo de telefone */}
            <div className="campoCadastro">
              <label htmlFor="inputTelefone" className="labelCampo">
                Telefone:
              </label>

              <div className="inputComIcone">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="24"
                  height="24"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#870B22"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M13.832 16.568a1 1 0 0 0 1.213-.303l.355-.465A2 2 0 0 1 17 15h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2A18 18 0 0 1 2 4a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v3a2 2 0 0 1-.8 1.6l-.468.351a1 1 0 0 0-.292 1.233 14 14 0 0 0 6.392 6.384" />
                </svg>

                <Input
                  id="inputTelefone"
                  placeholder="(DDD) 9 0000-0000"
                  type="text"
                  value={telefone}
                  onChange={(e) => {
                    setTelefone(e.target.value);
                    if (erro) setErro("");
                  }}
                />
              </div>
            </div>

            {/* Campo de e-mail */}
            <div className="campoCadastro">
              <label htmlFor="inputEmail" className="labelCampo">
                E-mail:
              </label>

              <div className="inputComIcone">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <rect width="20" height="16" x="2" y="4" rx="2" />
                  <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                </svg>

                <Input
                  id="inputEmail"
                  placeholder="Digite seu e-mail"
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (erro) setErro("");
                  }}
                />
              </div>
            </div>

            <div className="campoCadastro">
              <label htmlFor="inputSenhaPessoal" className="labelCampo">Senha pessoal:</label>
              <div className="inputComIcone"><Input id="inputSenhaPessoal" type="password" placeholder="Mínimo de 8 caracteres" value={senha} onChange={e => setSenha(e.target.value)} /></div>
            </div>

            <div className="campoCadastro">
              <label htmlFor="selectTipo" className="labelCampo">Tipo de cadastro:</label>
              <Select id="selectTipo" options={["Cadastrar nova fábrica", "Ingressar em fábrica existente"]} value={tipo} onChange={e => { setTipo(e.target.value); setCargo(""); setSenhaFabrica(""); }} />
            </div>

            {tipo && <>
              <div className="campoCadastro">
                <label htmlFor="inputFabrica" className="labelCampo">Nome da fábrica:</label>
                <div className="inputComIcone"><Input id="inputFabrica" placeholder="Nome da fábrica" value={fabrica} onChange={e => setFabrica(e.target.value)} /></div>
              </div>
              <div className="campoCadastro">
                <label htmlFor="inputSenhaFabrica" className="labelCampo">Senha da fábrica:</label>
                <div className="inputComIcone"><Input id="inputSenhaFabrica" type="password" placeholder={criar ? "Crie uma senha de pelo menos 8 caracteres" : "Informe a senha da fábrica"} value={senhaFabrica} onChange={e => setSenhaFabrica(e.target.value)} /></div>
              </div>
              <div className="campoCadastro">
                <label htmlFor="selectCargo" className="labelCampo">Cargo:</label>
                {criar ? <div className="inputComIcone"><Input id="selectCargo" value="Gerente" disabled /></div> : (
                  <Select id="selectCargo" options={["Gerente", "Gerente de produção", "Gerente de estoque", "Gerente de pedidos", "Outro"]} value={cargo} onChange={e => setCargo(e.target.value)} />
                )}
              </div>
            </>}

            {/* Botão de cadastrar */}
            <div className="botaoCadastrar">
              <Button texto={ocupado ? "Cadastrando..." : "Cadastrar"} type="submit" disabled={ocupado} />
            </div>

            <p className="jaTemConta">
              Já possui conta?{" "}
              <span
                role="button"
                tabIndex={0}
                className="linkVoltarLogin"
                onClick={() => navigate("/login")}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    navigate("/login");
                  }
                }}
              >
                Faça login
              </span>
            </p>
          </form>
        </div>
      </div>
    </div>
  );
}

export default Cadastro;