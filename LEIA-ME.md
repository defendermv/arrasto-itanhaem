# Arrasto · Itanhaém (site / app pessoal)

Duas abas: **Dia** (card completo por dia e hora, padrão 18h–19h) e **Semana** (resumo dos próximos 7 dias na janela 18h–19h, com veredito, onda, vento, chuva, maré e o "melhor dia"; toque num dia para abrir o card). Condições por dia e hora: veredito, maré, ondas + swell, vento, correnteza (com direção), chuva e temperatura.
Site estático — sem servidor, sem chave de API, sem custo.

## Publicar no GitHub Pages
1. Crie um repositório (ex.: `arrasto`) e envie **todo o conteúdo desta pasta** (index.html, app.js, *.css, tides.json, sw.js, manifest.webmanifest, assets/, design-system.html).
2. No GitHub: *Settings → Pages → Build and deployment → Deploy from a branch → `main` / `(root)`*.
3. O endereço sai como `https://SEU-USUARIO.github.io/arrasto/`.
4. No celular (Chrome/Android ou Safari/iPhone): abra o endereço → menu → **Adicionar à tela inicial**. Vira um ícone, abre em tela cheia.

## Atualizar a tábua de marés (1x por mês; só precisa cobrir os próximos 7 dias)
`tides.json` tem os horários/alturas de cada dia (hoje: dezembro/2026, de tabuademares.com).
Formato: `"2027-01-03": ["02:10=0.4", "08:30=1.1", "14:20=0.5", "20:40=1.2"]`.
Peça ao Claude: "atualiza a tábua de marés do mês que vem" — ele lê a tabela do mês e regrava o arquivo.
Dia sem tábua salva: o site mostra "maré estimada" e um campo para digitar a tábua na hora.

## Limites
- Consulta de hoje até **7 dias à frente** (limite do mar e da maré; o seletor de data já respeita isso).
- Ondas e correnteza são de modelo (Open-Meteo Marine), não medição na praia.
- Tábua de marés é referência para pesca, **não serve para navegação**.

## Design system
`design-system.html` (abra no navegador) documenta cores, ícones por clima, veredito, tipografia. Os valores ficam em `tokens.css`.
