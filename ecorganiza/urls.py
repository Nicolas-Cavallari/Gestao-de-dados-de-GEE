from django.contrib.auth.views import LogoutView
from django.urls import path

from inventario import views


urlpatterns = [
    path("", views.inicio, name="inicio"),
    path("entrar/", views.Entrada.as_view(), name="login"),
    path("sair/", LogoutView.as_view(), name="logout"),
    path("usuarios/", views.usuarios, name="usuarios"),
    path("importacoes/", views.importacoes, name="configurar"),
    path("modelos/configuracao/", views.baixar_configuracao, name="modelo_configuracao"),
    path("inventarios/<uuid:inventario_id>/", views.painel, name="painel"),
    path("inventarios/<uuid:inventario_id>/pendencias/", views.pendencias, name="pendencias"),
    path("inventarios/<uuid:inventario_id>/pendencias/<int:achado_id>/revisar/", views.revisar, name="revisar_achado"),
    path("inventarios/<uuid:inventario_id>/matriz/", views.matriz, name="matriz"),
    path("inventarios/<uuid:inventario_id>/itens/<int:item_id>/", views.detalhe_item, name="detalhe_item"),
    path("inventarios/<uuid:inventario_id>/registros/<uuid:registro_id>/", views.detalhe_registro, name="detalhe_registro"),
    path("inventarios/<uuid:inventario_id>/registros/<uuid:registro_id>/revisar/", views.revisar, name="revisar_registro"),
    path("inventarios/<uuid:inventario_id>/comprovantes/<uuid:comprovante_id>/", views.baixar_comprovante, name="baixar_comprovante"),
    path("inventarios/<uuid:inventario_id>/importacoes/", views.importacoes, name="importacoes"),
    path("inventarios/<uuid:inventario_id>/arquivos/<str:tipo>/", views.baixar, name="baixar"),
]
