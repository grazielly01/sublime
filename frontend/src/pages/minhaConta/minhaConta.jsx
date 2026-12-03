import "./minhaConta.css";
import { useState, useEffect } from "react";
import Sidebar from "../../componentes/Sidebar/Sidebar.jsx";
import Header from "../../componentes/Header/Header.jsx";
import Input from "../../componentes/Input/Input.jsx";
import Button from "../../componentes/Button/Button.jsx";
import { motion } from "motion/react";
import { API_URL, requisicaoPerfil, notificarFotoPerfil } from "../../services/api.js";

const IconeBonecoBranco = () => (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <circle cx="12" cy="8.2" r="3.8" fill="#FFFFFF" />
        <path
            d="M5 19.6C5 16.5 8.13 14.2 12 14.2C15.87 14.2 19 16.5 19 19.6"
            fill="#FFFFFF"
        />
    </svg>
);

function MinhaConta() {
    const [nome, setNome] = useState("");
    const [email, setEmail] = useState("");
    const [telefone, setTelefone] = useState("");
    const [cargo, setCargo] = useState("");
    const [fotoUrl, setFotoUrl] = useState("");
    const [ocupado, setOcupado] = useState(false);
    const [carregandoPerfil, setCarregandoPerfil] = useState(true);

    useEffect(() => {
        let ativo = true;

        const carregarPerfil = async () => {
            try {
                const [usuario, imagem] = await Promise.all([
                    requisicaoPerfil(),
                    requisicaoPerfil("/foto")
                ]);

                if (!ativo) return;

                setNome(usuario.nome || "");
                setEmail(usuario.email || "");
                setTelefone(usuario.telefone || "");
                setCargo(usuario.cargo || "");
                setFotoUrl(imagem.foto || "");
            } catch (error) {
                if (ativo) {
                    console.error("Erro ao carregar perfil:", error);
                }
            } finally {
                if (ativo) setCarregandoPerfil(false);
            }
        };

        carregarPerfil();

        return () => {
            ativo = false;
        };
    }, []);

    const handleTrocarFoto = async (e) => {
        const arquivo = e.target.files?.[0];
        e.target.value = "";

        if (!arquivo || ocupado || carregandoPerfil) return;

        if (!["image/png", "image/jpeg", "image/webp"].includes(arquivo.type)) {
            alert("Selecione uma imagem válida (JPG, JPEG, PNG ou WEBP).");
            return;
        }

        if (arquivo.size > 5 * 1024 * 1024) {
            alert("A foto deve ter até 5 MB.");
            return;
        }

        try {
            setOcupado(true);

            const formulario = new FormData();
            formulario.append("foto", arquivo);

            const dados = await requisicaoPerfil("/foto", "PUT", formulario);

            setFotoUrl(dados.foto || "");
            notificarFotoPerfil();
        } catch (error) {
            console.error("Erro ao alterar foto:", error);
            alert(error.message);
        } finally {
            setOcupado(false);
        }
    };

    const handleExcluirFoto = async () => {
        if (ocupado || carregandoPerfil) return;

        if (!window.confirm("Deseja excluir sua foto de perfil?")) return;

        try {
            setOcupado(true);

            await requisicaoPerfil("/foto", "DELETE");

            setFotoUrl("");
            notificarFotoPerfil();
        } catch (error) {
            console.error("Erro ao excluir foto:", error);
            alert(error.message);
        } finally {
            setOcupado(false);
        }
    };

    const salvarUsuario = async () => {
        try {
            const resposta = await fetch(`${API_URL}/usuarios`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    nome,
                    email,
                    telefone,
                    cargo
                })
            });

            const dados = await resposta.json();

            if (!resposta.ok) {
                throw new Error(dados.error || "Erro ao salvar usuário.");
            }

            console.log("Dados atualizados com sucesso:", dados);
            alert("Informações salvas com sucesso!");
        } catch (error) {
            console.error("ERRO AO SALVAR USUÁRIO.", error);
            alert(error.message);
        }
    };

    return (
        <div className="tudoMinhaConta">
            <Sidebar paginaAtiva="Minha conta" />

            <div className="tudoMenosSidebar tudoMenosSidebarMinhaConta">
                <Header nomeIndustria="Sweet Sunset" />

                <div className="conteudoMinhaConta conteudoMinhaConta2">
                    <div className="cabecalhoMinhaConta">
                        <h1 className="tituloMinhaConta">Minha conta</h1>
                        <p className="subtituloMinhaConta">Suas informações pessoais</p>
                    </div>

                    <div className="duasAbas">
                        <div className="abaEsquerda">
                            <div className="infosAbaEsquerda">
                                <div className="fotinhaENome">
                                    <label
                                        className="iconUser"
                                        htmlFor="uploadImagemMinhaConta"
                                        style={{ cursor: ocupado || carregandoPerfil ? "default" : "pointer" }}
                                        title="Alterar foto de perfil"
                                    >
                                        {fotoUrl ? (
                                            <img
                                                src={fotoUrl}
                                                alt="Foto de perfil do usuário"
                                                className="fotoUsuarioReal"
                                            />
                                        ) : (
                                            <div className="avatarPadraoCirculo">
                                                <IconeBonecoBranco />
                                            </div>
                                        )}
                                    </label>
                                    <h3>{nome || "Mariana Oliveira"}</h3>
                                    <p>{cargo || "Gerente"}</p>
                                </div>

                                <div className="tarjaPlano">
                                    <h2>Sweet Sunset Indústria</h2>
                                    <p>Plano ERP Pro: Ativo</p>
                                </div>

                                <div className="alterarFoto" style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                                    <input
                                        className="inputAlterarFoto"
                                        type="file"
                                        id="uploadImagemMinhaConta"
                                        accept="image/png,image/jpeg,image/jpg,image/webp"
                                        onChange={handleTrocarFoto}
                                        disabled={ocupado || carregandoPerfil}
                                    />
                                    <label htmlFor="uploadImagemMinhaConta" className="botaoAlterarFoto">
                                        {ocupado ? "Aguarde..." : carregandoPerfil ? "Carregando..." : fotoUrl ? "Alterar foto" : "Adicionar foto"}
                                    </label>
                                    {fotoUrl && (
                                        <button
                                            type="button"
                                            className="botaoAlterarFoto"
                                            onClick={handleExcluirFoto}
                                            disabled={ocupado || carregandoPerfil}
                                        >
                                            Excluir foto
                                        </button>
                                    )}
                                </div>
                            </div>
                        </div>

                        <div className="abaDireita">
                            <div className="infosAbaDireita">
                                <h2>Dados pessoais</h2>

                                <div className="outrosInputs">
                                    <div>
                                        <label className="labelsInputs">Nome completo</label>
                                        <Input
                                            type="text"
                                            placeholder="Mariana Oliveira Moraes"
                                            value={nome}
                                            onChange={(e) => setNome(e.target.value)}
                                        />
                                    </div>

                                    <div>
                                        <label className="labelsInputs">Email</label>
                                        <Input
                                            type="email"
                                            placeholder="MarianaOlive077@gmail.com"
                                            value={email}
                                            onChange={(e) => setEmail(e.target.value)}
                                        />
                                    </div>

                                    <div>
                                        <label className="labelsInputs">Telefone</label>
                                        <Input
                                            type="text"
                                            placeholder="(11) 9 8765-4321"
                                            value={telefone}
                                            onChange={(e) => setTelefone(e.target.value)}
                                        />
                                    </div>

                                    <div>
                                        <label className="labelsInputs">Cargo</label>
                                        <Input
                                            type="text"
                                            placeholder="Gerente"
                                            value={cargo}
                                            onChange={(e) => setCargo(e.target.value)}
                                        />
                                    </div>
                                </div>

                                <div className="botoesDadosPessoais">
                                    <Button texto="Salvar" onClick={salvarUsuario} />
                                    <Button id="buttonAlterarSenha" type="button" texto="Alterar senha" />
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default MinhaConta;