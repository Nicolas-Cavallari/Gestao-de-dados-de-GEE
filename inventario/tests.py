import os
from collections import Counter
from datetime import date
from io import BytesIO, StringIO
from pathlib import Path
from unittest import skipUnless
from unittest.mock import patch

from django.core.management import call_command
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import Client, TestCase, override_settings
from django.urls import reverse
from openpyxl import Workbook, load_workbook

from .demo import vale_sul
from .exportacao import exportar_inventario, modelo_configuracao
from .models import Achado, Empresa, Inventario, ItemEsperado, Lote, Registro, Usuario
from .normalizacao import conversao, quantidade, unidade
from .planilhas import Arquivo, ErroPlanilha
from .servicos import configurar, importar_coleta, importar_revisao


def arquivo_de_abas(nome, abas):
    livro = Workbook(write_only=True)
    for titulo, linhas in abas.items():
        aba = livro.create_sheet(titulo)
        for linha in linhas:
            aba.append(linha)
    buffer = BytesIO()
    livro.save(buffer)
    return Arquivo.recebido(nome, buffer.getvalue())


def coleta(*linhas):
    return arquivo_de_abas("coleta.xlsx", {"Dados recebidos": [
        ["ID", "Unidade", "Mês", "Fonte", "Quantidade", "Unidade de medida", "Evidência", "Mês da evidência"], *linhas,
    ]})


def revisao(inventario, *linhas):
    inventario.refresh_from_db()
    return arquivo_de_abas("rev.xlsx", {
        "Inventário": [["Chave do inventário", "Versão"], [str(inventario.id), inventario.versao]],
        "Revisão": [["Registro", "Ação", "Justificativa", "Evidência", "Mês da evidência", "Tipo do valor"], *linhas],
    })


@override_settings(PASSWORD_HASHERS=["django.contrib.auth.hashers.MD5PasswordHasher"])
class PortalTest(TestCase):
    @classmethod
    def setUpTestData(cls):
        empresa = Empresa.objects.create(codigo="exemplo", nome="Empresa A")
        outra = Empresa.objects.create(codigo="outra", nome="Empresa B")
        cls.admin = Usuario.objects.create_user("admin.a", password="senha de teste", empresa=empresa, perfil="admin")
        cls.colaborador = Usuario.objects.create_user("pessoa.a", password="senha de teste", empresa=empresa)
        cls.externo = Usuario.objects.create_user("admin.b", password="senha de teste", empresa=outra, perfil="admin")
        planilha = modelo_configuracao({
            "inventario": [{
                "nome": "Inventário de exemplo", "inicio": "2025-01", "fim": "2025-02",
                "abordagem": "Controle operacional", "prazo": 10,
            }],
            "regras": [
                {"unidade": "Fábrica", "aliases_unidade": "Fabrica A", "fonte": "Energia", "medida": "kWh",
                 "evidencia": "Fatura", "permite_zero": "Não"},
                {"unidade": "Escritório", "fonte": "Energia", "medida": "kWh",
                 "aplicavel": "Não", "justificativa": "Fora do limite configurado"},
            ],
        })
        cls.inventario = configurar(Arquivo.recebido("cfg.xlsx", planilha.getvalue()), cls.admin).inventario

    def test_quantidade_ambigua_e_conversao_exata(self):
        self.assertIsNone(quantidade("1.234"))
        self.assertIsNone(quantidade(True))
        self.assertEqual(str(quantidade("1.234,56")), "1234.56")
        self.assertEqual(conversao(unidade("m3"), "L"), 1000)
        self.assertEqual(conversao("kWh", "MJ"), quantidade("3,6"))
        self.assertIsNone(conversao("L", "kg"))
        self.assertIsNone(conversao(unidade("ML"), "L"))

    def test_fluxo_de_coleta_revisao_e_exportacao(self):
        i = self.inventario
        fonte = coleta(
            [1, "Fabrica A", "jan/2025", "Energia", 1.4, "MWh"],
            [2, "Fábrica", "jan/2025", "Energia", 1400, "kwh", "FAT-2", "2025-01"],
        )
        lote = importar_coleta(fonte, i.id, self.admin).lote
        self.assertEqual(bytes(lote.original), fonte.conteudo)
        self.assertTrue(importar_coleta(fonte, i.id, self.admin).repetido)
        ativo = i.achados.filter(encerrado_em__isnull=True)
        self.assertTrue(set(ativo.values_list("codigo", flat=True)) >= {"R01", "R02", "R05", "R06"})
        r1, r2 = list(lote.registros.order_by("linha"))
        self.assertEqual(r1.quantidade, "1400")
        self.assertEqual(r1.campos["dados"]["quantidade"], 1.4)
        self.assertEqual(r1.campos["dados"]["medida"], "MWh")

        tentativa = revisao(i, [str(r1.id), "Aprovar", "Tentativa sem comprovante"])
        with self.assertRaises(ErroPlanilha):
            importar_revisao(tentativa, i.id, self.admin)
        self.assertFalse(i.lotes.filter(tipo=Lote.Tipo.REVISAO).exists())

        atual = revisao(i, [str(r2.id), "Selecionar", "FAT-2 é o documento correto"])
        importar_revisao(atual, i.id, self.admin)
        self.assertTrue(importar_revisao(atual, i.id, self.admin).repetido)
        r1.refresh_from_db()
        self.assertTrue(r1.arquivado)
        self.assertTrue(i.achados.filter(codigo="R02", encerrado_em__isnull=False).exists())
        aprovacao = revisao(i, [str(r2.id), "Aprovar", "Fatura conferida"])
        importar_revisao(aprovacao, i.id, self.admin)
        r2.refresh_from_db()
        self.assertTrue(r2.aprovado)
        self.assertEqual(r2.qualidade, "B")

        i.refresh_from_db()
        livro = load_workbook(exportar_inventario(i))
        aprovados = list(livro["Dados aprovados"].values)
        self.assertEqual(len(aprovados), 2)
        self.assertEqual(aprovados[1][6], 1400)
        self.assertEqual(aprovados[1][7], "kWh")
        self.assertIn("Dados originais", livro.sheetnames)
        self.assertIn("Inconsistências", livro.sheetnames)
        self.assertIn("Histórico", livro.sheetnames)
        livro.close()

        com_reenvio = coleta([3, "Fábrica", "jan/2025", "Energia", 1401, "kWh", "FAT-3", "2025-01"])
        importar_coleta(com_reenvio, i.id, self.admin)
        r2.refresh_from_db()
        self.assertFalse(r2.aprovado)
        self.assertTrue(r2.decisoes.filter(acao="reabrir", automatica=True).exists())

    def test_quarentena_regras_de_formato_e_celula_inerte_na_exportacao(self):
        i = self.inventario
        lote = importar_coleta(coleta(
            [1, "Não cadastrada", "mar/2025", "Energia", -7, "kWh"],
            [2, "Fábrica", "jan/2025", "Energia", "=1+1", "kWh"],
            [3, "Fábrica", "fev/2025", "Energia", 0, "kg", "FAT-3", "2025-01"],
        ), i.id, self.admin).lote
        codigos = set(i.achados.values_list("codigo", flat=True))
        self.assertTrue(codigos >= {"R03", "R04", "R12", "R13", "R15", "R17", "R19"})
        self.assertEqual(lote.registros.filter(item__isnull=True).count(), 1)
        i.refresh_from_db()
        livro = load_workbook(exportar_inventario(i))
        formulas_originais = [c for row in livro["Dados originais"].iter_rows() for c in row if c.value == "=1+1"]
        self.assertEqual(len(formulas_originais), 1)
        self.assertEqual(formulas_originais[0].data_type, "s")
        livro.close()

    def test_detalhe_renderiza_referencia_documental_opcional(self):
        inventario = self.inventario
        arquivo = arquivo_de_abas("referencias.xlsx", {"Dados recebidos": [
            ["ID", "Unidade", "Mês", "Fonte", "Quantidade", "Unidade de medida", "Evidência", "Ordem de serviço"],
            [1, "Fábrica", "jan/2025", "Energia", "a confirmar", "kWh"],
            [2, "Fábrica", "jan/2025", "Energia", 125, "kWh", "FAT-2"],
            [3, "Fábrica", "jan/2025", "Energia", 130, "kWh", None, "OS-3"],
            [4, "Fábrica", "jan/2025", "Energia", 135, "kWh", "FAT-4", "OS-4"],
        ]})
        lote = importar_coleta(arquivo, inventario.id, self.admin).lote
        registro_pendente = lote.registros.get(id_original="1")
        url_item = reverse("detalhe_item", args=[inventario.id, registro_pendente.item_id])
        self.client.force_login(self.admin)
        self.assertContains(self.client.get(reverse("pendencias", args=[inventario.id])), url_item)
        detalhe = self.client.get(url_item)
        self.assertTemplateUsed(detalhe, "inventario/detalhe.html")
        self.assertContains(detalhe, "a confirmar")
        self.assertContains(detalhe, "Quantidade inválida")

        for id_original, referencia in [("1", "—"), ("2", "FAT-2"), ("3", "OS-3"), ("4", "FAT-4")]:
            with self.subTest(id_original=id_original):
                registro = lote.registros.get(id_original=id_original)
                url = reverse("detalhe_registro", args=[inventario.id, registro.id])
                self.assertContains(self.client.get(url), f"<dt>Referência documental</dt><dd>{referencia}</dd>", html=True)

    def test_empresa_e_perfil_no_servidor(self):
        i = self.inventario
        pagina = reverse("painel", args=[i.id])
        download = reverse("baixar", args=[i.id, "organizado"])
        upload = reverse("importacoes", args=[i.id])
        item = ItemEsperado.objects.filter(regra__inventario=i).first()
        detalhe = reverse("detalhe_item", args=[i.id, item.id])
        self.assertEqual(self.client.get(pagina).status_code, 302)
        self.client.force_login(self.externo)
        for url in (pagina, download, upload, detalhe):
            self.assertEqual(self.client.get(url).status_code, 404)
        self.assertEqual(self.client.post(upload, {"tipo": "coleta"}).status_code, 404)

        self.client.force_login(self.colaborador)
        for url in (pagina, download, upload, detalhe, reverse("matriz", args=[i.id]), reverse("pendencias", args=[i.id])):
            resposta = self.client.get(url)
            self.assertEqual(resposta.status_code, 200, url)
            self.assertIn("no-store", resposta.headers["Cache-Control"])
            self.assertIn("frame-ancestors 'none'", resposta.headers["Content-Security-Policy"])
        self.assertEqual(self.client.post(upload, {"tipo": "coleta"}).status_code, 403)
        self.assertEqual(self.client.get(reverse("baixar", args=[i.id, "revisao"])).status_code, 403)
        self.assertEqual(self.client.get(reverse("modelo_configuracao")).status_code, 403)

    def test_fluxo_http_com_csrf_e_planilha_invalida(self):
        self.client = Client(enforce_csrf_checks=True)
        login = reverse("login")
        self.client.get(login)
        csrf = self.client.cookies["csrftoken"].value
        self.assertEqual(self.client.post(login, {
            "username": self.admin.username, "password": "senha de teste", "csrfmiddlewaretoken": csrf,
        }).status_code, 302)
        url = reverse("importacoes", args=[self.inventario.id])
        self.assertEqual(self.client.post(url, {"tipo": "coleta"}).status_code, 403)
        csrf = self.client.cookies["csrftoken"].value
        pacote = {"tipo": "coleta", "csrfmiddlewaretoken": csrf}
        invalida = SimpleUploadedFile("invalida.xlsx", b"arquivo sem estrutura de planilha")
        r = self.client.post(url, pacote | {"coleta-arquivo": invalida})
        self.assertContains(r, "O arquivo não pôde ser lido")
        entrada = coleta([1, "Fábrica", "jan/2025", "Energia", 16, "kWh", "FAT-1", "2025-01"])
        r = self.client.post(url, pacote | {"coleta-arquivo": SimpleUploadedFile(entrada.nome, entrada.conteudo)}, follow=True)
        self.assertContains(r, "processadas na versão")
        self.assertEqual(self.inventario.lotes.filter(tipo=Lote.Tipo.COLETA).count(), 1)

    def test_primeira_importacao_csv_com_cabecalho_variavel_e_sem_ids(self):
        self.client.force_login(self.externo)
        arquivo = (
            "Relatório operacional\r\n"
            "Filial;Período de apuração;Insumo;Consumo (kWh)\r\n"
            "Norte;01/2025;Energia;1.234,50\r\n"
            "Norte;jan/2025;Energia;1.234,50\r\n"
            "Norte;2025/03;Energia;840\r\n"
        ).encode("utf-8-sig")
        resposta = self.client.post(reverse("configurar"), {
            "tipo": "coleta", "coleta-arquivo": SimpleUploadedFile("medicoes.csv", arquivo),
        }, follow=True)
        self.assertContains(resposta, "Matriz observada")
        inventario = Inventario.objects.get(empresa=self.externo.empresa)
        self.assertTrue(inventario.inferido)
        self.assertEqual(inventario.competencias(), [date(2025, 1, 1), date(2025, 3, 1)])
        registros = Registro.objects.filter(lote__inventario=inventario).order_by("linha")
        self.assertEqual(list(registros.values_list("quantidade", flat=True)), ["1234.5", "1234.5", "840"])
        self.assertEqual(registros.exclude(id_original="").count(), 0)
        self.assertEqual(registros[0].campos["leitura"]["colunas"]["quantidade"], "D")
        self.assertEqual(bytes(registros[0].lote.original), arquivo)
        self.assertEqual(list(inventario.achados.filter(codigo__in=["R01", "R02"]).values_list("codigo", flat=True)), ["R02"])

    def test_importa_colunas_de_competencia_e_de_atividade(self):
        arquivo = arquivo_de_abas("indicadores.xlsx", {
            "Relatório anual": [
                ["Ano-base 2025"],
                ["Filial", "Insumo", "Jan", "Fev"],
                [None, None, "L", "L"],
                ["Norte", "Diesel", 75, 60],
                ["Total geral", None, 75, 60],
            ],
            "Indicadores": [
                ["Site", "Reporting period", "Eletricidade (kWh)", "Diesel (L)"],
                ["Sul", "Mar 2025", 1500, 95],
            ],
        })
        resultado = importar_coleta(arquivo, None, self.admin)
        registros = resultado.lote.registros.filter(item__isnull=False).order_by("aba", "linha", "coluna")
        self.assertEqual(list(registros.values_list("coluna", "quantidade")),
                         [(3, "1500"), (4, "95"), (3, "75"), (4, "60")])
        self.assertEqual(registros[2].periodo, date(2025, 1, 1))
        self.assertEqual(registros[3].periodo, date(2025, 2, 1))
        self.assertTrue(resultado.inventario.achados.filter(codigo="R24").exists())
        self.assertFalse(resultado.inventario.achados.filter(codigo__in=["R01", "R02", "R23"]).exists())

    def test_planilha_sem_cabecalho_e_remapeamento_com_historico(self):
        arquivo = arquivo_de_abas("sem-rotulos.xlsx", {"Medições": [
            ["Unidade Norte", "Diesel", "jan/2025", "1.100,0 L"],
            ["Unidade Norte", "Diesel", "fev/2025", "1100 L"],
        ]})
        inicial = importar_coleta(arquivo, None, self.admin)
        self.assertEqual(inicial.lote.registros.filter(item__isnull=True).count(), 2)
        self.assertTrue(inicial.inventario.achados.filter(codigo="R23", encerrado_em__isnull=True).exists())
        orientacao = {"cabecalho": 0, "colunas": {"unidade": 0, "fonte": 1, "periodo": 2, "quantidade": 3}}
        mapeado = importar_coleta(arquivo, inicial.inventario.pk, self.admin, orientacao)
        self.assertEqual(list(mapeado.lote.registros.values_list("quantidade", flat=True)), ["1100", "1100"])
        self.assertEqual(inicial.lote.registros.filter(arquivado=True).count(), 2)
        self.assertTrue(mapeado.lote.decisoes.filter(acao="remapear").exists())
        self.assertFalse(inicial.inventario.achados.filter(codigo="R23", encerrado_em__isnull=True).exists())
        self.assertTrue(importar_coleta(arquivo, inicial.inventario.pk, self.admin, orientacao).repetido)

    def test_limite_de_login_e_revogacao_de_sessao(self):
        login = reverse("login")
        for _ in range(8):
            self.assertEqual(self.client.post(login, {"username": "erro", "password": "senha errada"}).status_code, 200)
        self.assertEqual(self.client.post(login, {"username": "ERRO", "password": "senha errada"}).status_code, 429)
        self.client.force_login(self.colaborador)
        call_command("bloquear_usuario", self.colaborador.username, stdout=StringIO())
        call_command("bloquear_usuario", self.colaborador.username, reativar=True, stdout=StringIO())
        self.assertEqual(self.client.get(reverse("inicio")).status_code, 302)
        self.assertIn(reverse("login"), self.client.get(reverse("inicio")).url)

    def test_cadastro_web_respeita_empresa_e_perfil(self):
        client = Client(enforce_csrf_checks=True)
        url = reverse("usuarios")
        dados = {
            "first_name": "Pessoa da equipe", "username": "NOVO.USUARIO",
            "password1": "Trilha-Verde-29-Torneira", "password2": "Trilha-Verde-29-Torneira",
            "perfil": Usuario.Perfil.ADMIN, "empresa": self.externo.empresa_id, "is_superuser": "true",
        }
        self.assertEqual(client.get(url).status_code, 302)
        client.force_login(self.colaborador)
        self.assertEqual(client.get(url).status_code, 403)

        client.force_login(self.admin)
        pagina = client.get(url)
        self.assertContains(pagina, "Cadastrar colaborador")
        self.assertNotContains(pagina, self.externo.username)
        self.assertEqual(client.post(url, dados).status_code, 403)
        dados["csrfmiddlewaretoken"] = client.cookies["csrftoken"].value
        self.assertEqual(client.post(url, dados).status_code, 302)
        usuario = Usuario.objects.get(username="novo.usuario")
        self.assertEqual(usuario.empresa_id, self.admin.empresa_id)
        self.assertEqual(usuario.perfil, Usuario.Perfil.COLABORADOR)
        self.assertFalse(usuario.is_superuser)
        self.assertTrue(usuario.check_password(dados["password1"]))
        self.assertEqual(client.post(url, dados).status_code, 200)
        self.assertEqual(Usuario.objects.filter(username="novo.usuario").count(), 1)
        self.assertTrue(Client().login(username=usuario.username, password=dados["password1"]))

    @skipUnless(os.environ.get("ECO_KIT_TEST_FILE"), "Forneça ECO_KIT_TEST_FILE para testar o kit original.")
    @patch("inventario.servicos.timezone.localdate", return_value=date(2026, 12, 2))
    def test_gabarito_no_kit_original(self, _):
        caminho = Path(os.environ["ECO_KIT_TEST_FILE"])
        inventario = configurar(vale_sul(), self.admin, demonstracao=True).inventario
        arquivo = Arquivo.recebido(caminho.name, caminho.read_bytes())
        lote = importar_coleta(arquivo, inventario.id, self.admin).lote
        self.assertEqual(lote.linhas, 120)
        self.assertEqual(Counter(ItemEsperado.objects.filter(regra__inventario=inventario).values_list("situacao", flat=True)),
                         Counter({"verificado": 110, "pendente": 9, "faltante": 1}))
        contagem = Counter(inventario.achados.exclude(gravidade=Achado.Gravidade.INFO).values_list("codigo", flat=True))
        self.assertEqual(contagem, Counter(R08=4, R06=2, R07=1, R01=1, R02=1, R03=1))
        self.assertEqual(inventario.achados.filter(codigo="R11").count(), 18)
        suspeito = Registro.objects.get(lote=lote, id_original="109")
        self.assertEqual(suspeito.quantidade, "4790")
        self.assertFalse(inventario.achados.filter(codigo="R09").exists())
        correcao = revisao(inventario, [str(suspeito.id), "Documentar", "Remetente declarou valor de memória.", None, None, "Estimado"])
        importar_revisao(correcao, inventario.id, self.admin)
        self.assertTrue(inventario.achados.filter(codigo="R09", encerrado_em__isnull=True).exists())
        self.assertTrue(inventario.achados.filter(codigo="R07", registro=suspeito, encerrado_em__isnull=True).exists())


