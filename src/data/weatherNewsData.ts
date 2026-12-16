import { WeatherNewsItem } from '../types';

export const WEATHER_NEWS_ARTICLES: WeatherNewsItem[] = [
  {
    id: 'news-scenari-autunno-inverno-ecmwf-noaa',
    title: 'Scenari Meteo Autunno e Inverno: Proiezioni ECMWF e NOAA per Mediterraneo, Italia e Calabria',
    summary: 'Rapporto quotidiano dal web sui modelli climatici a lungo termine: transizione ENSO, anomalie termiche del Tirreno, circolazione atlantica e attese per la neve sulla Sila e in Presila.',
    content: `Le proiezioni stagionali a lungo termine elaborate dai principali centri internazionali di calcolo — in primo luogo il centro europeo ECMWF (Copernicus C3S) e lo statunitense NOAA (Climate Prediction Center) — delineano i possibili quadri evolutivi per il trimestre autunnale (ottobre-novembre-dicembre) e per la successiva stagione invernale.

1. QUADRO TERMICO E ANOMALIE MARINE:
I modelli concordano su una prima parte d'autunno ancora contrassegnata da temperature superiori alla norma climatica (+0.8°C / +1.5°C) su tutto il bacino del Mediterraneo centrale. La temperatura superficiale del Mar Tirreno e del Mar Jonio, attualmente superiore alle medie trentennali fino a +2°C, costituirà un imponente serbatoio di calore latente e umidità. Ciò significa che al primo ingresso di aria fresca atlantica o artica si verificheranno contrasti termodinamici molto marcati, con potenziale innesco di intense ciclogenesi mediterranee e rischio di piogge torrenziali e temporali stazionari sui versanti esposti (effetto stau calabrese).

2. TELECONNESSIONI: TRANSIZIONE LA NIÑA E INDICE NAO:
Sul fronte delle oscillazioni oceanico-atmosferiche, il fenomeno ENSO nell'Oceano Pacifico evidenzia una moderata tendenza verso condizioni di La Niña debole. A livello europeo, la combinazione tra La Niña e anomalie nelle correnti a getto favorisce una circolazione atlantica ondulata, con un indice NAO (North Atlantic Oscillation) alternante tra fasi neutre e brevi fasi negative: questo scenario aprirebbe la strada a saccature depressionarie capaci di affondare verso la Penisola Iberica e il Tirreno, garantendo frequenti regimi precipitativi per la Calabria e la Presila.

3. SCENARI INVERNALI E PROSPETTIVE DI NEVE IN SILA:
Per i mesi invernali (gennaio-febbraio-marzo), le proiezioni probabilistiche ECMWF indicano una progressiva ondulazione del getto polare. Se da un lato le anomalie termiche medie trimestrali potrebbero rimanere lievemente positive a causa della tendenza al riscaldamento globale, dall'altro aumenta la variabilità estrema: si prevede l'alternanza tra finestre anticicloniche sub-tropicali e rapidi affondi di masse d'aria artico-marittima o artico-continentale (dalla Russia/Balcani). Sull'Altopiano Silano (Monte Botte Donato, Camigliatello, Lorica) questo si tradurrà in buone probabilità di nevicate consistenti sopra i 1200-1400 metri, con temporanei episodi di neve a quote collinari (600-700 m a Casole Bruzio) in concomitanza con le ciclogenesi ioniche.`,
    category: 'scenari',
    categoryLabel: 'Scenari Autunno & Inverno',
    date: '2026-09-19',
    publishedAt: 'Oggi, 08:15',
    authorOrSource: 'Copernicus Climate Change Service (C3S) / ECMWF & NOAA CPC',
    sourceUrl: 'https://climate.copernicus.eu/',
    badge: 'Scenario Stagionale',
    badgeColor: 'blue',
    featured: true,
    relatedLocation: 'Bacino del Mediterraneo, Italia Meridionale, Calabria e Sila',
    tags: ['Scenari Autunno', 'Inverno 2026-2027', 'ECMWF', 'La Niña', 'Neve Sila', 'Copernicus', 'NOAA'],
    keyData: {
      temperatureTrend: 'Anomalia termica autunnale prevista: +1.0°C / +1.5°C sul Mediterraneo',
      rainAnomaly: 'Precipitazioni attese: nella media o leggermente superiori sul versante tirrenico e presilano',
      snowLevel: 'Neve attesa sui rilievi silani (>1300 m) a partire da fine novembre/dicembre'
    }
  },
  {
    id: 'news-scenari-vortice-polare-stratwarming',
    title: 'Monitoraggio Vortice Polare e Stratosfera: I Primi Segnali per l’Inverno sull’Appennino Calabro',
    summary: 'Analisi dei primi indici stratosferici autunnali (QBO, flusso di calore e geopotenziali): come la salute del vortice polare influenzerà le ondate di freddo verso il Sud Italia.',
    content: `Ogni anno, all'avvicinarsi dell'autunno astronomico, la comunità scientifica internazionale volge lo sguardo alla stratosfera artica per monitorare la formazione e il consolidamento del Vortice Polare (Polar Vortex).

Dall'analisi delle quote a 10 e 30 hPa condotta dai centri di previsione climatica (Met Office, DWD, ECMWF), emergono indici di Quasi-Biennial Oscillation (QBO) in fase propizia a un maggiore disturbo del getto polare nella seconda parte della stagione fredda. Un vortice polare disturbato o soggetto a fenomeni di Stratwarming (riscaldamento stratosferico improvviso) aumenta statisticamente la probabilità di split o discese di masse d'aria gelida di estrazione siberiana (il cosiddetto Burian) verso l'Europa meridionale.

Nel contesto microclimatico della Presila Cosentina e della Sila, configurazioni con blocco anticiclonico sulla Scandinavia e depressione fredda sul Mar Ionio rappresentano la ricetta perfetta per le grandi nevicate con stau da Grecale/Tramontana, con precipitazioni nevose che possono raggiungere agevolmente quote collinari (500-600 m). Il monitoraggio continuerà quotidianamente con l'evoluzione dei parametri stratosferici di ottobre.`,
    category: 'scenari',
    categoryLabel: 'Scenari Autunno & Inverno',
    date: '2026-09-17',
    publishedAt: '17 Settembre 2026',
    authorOrSource: 'Centro Studi Clima & Stratosfera Polare / WMO',
    sourceUrl: 'https://public.wmo.int/',
    badge: 'Prospettive Invernali',
    badgeColor: 'purple',
    featured: false,
    relatedLocation: 'Stratosfera Polare, Europa, Sila e Appennino Calabro',
    tags: ['Vortice Polare', 'Stratosfera', 'Stratwarming', 'Inverno', 'Neve', 'QBO'],
    keyData: {
      temperatureTrend: 'Possibili fasi fredde intense tra gennaio e febbraio in caso di split polare',
      snowLevel: 'Potenziale neve a bassa quota durante discese artiche balcaniche'
    }
  },
  {
    id: 'news-casole-microclima-brezze',
    title: 'Brezze di Monte e Inversione Termica: Il Microclima Peculiare di Casole Bruzio e della Presila',
    summary: 'Come l’altitudine a 650 m s.l.m. e il declivio verso la Valle del Crati generano notevoli gradienti microclimatici, venti catabatici notturni dalla Sila e mitigazione estiva.',
    content: `La posizione geografica di Casole Bruzio, incastonato a circa 650-670 metri sul livello del mare sulle prime pendici occidentali della Sila Grande (comune di Casali del Manco), crea condizioni microclimatiche affascinanti e radicalmente diverse da quelle del fondovalle cosentino.

Nelle limpide notti di calma anticiclonica, mentre il fondovalle del Crati (Cosenza, Rende, Montalto a 200-240 m) sperimenta intense inversioni termiche con accumulo di aria fredda e umida sul suolo, Casole Bruzio beneficia del deflusso continuo delle brezze catabatiche (di monte) che scendono dai valichi silani verso valle. Questo impedisce il ristagno dell'umidità e produce spesso temperature notturne minime più miti di 2-4°C rispetto alla pianura durante l'inverno.

Al contrario, nei mesi estivi l'altitudine garantisce un netto sollievo termico: le massime diurne risultano mediamente inferiori di 4-6°C rispetto alle torride conche urbane di Cosenza, con tassi di umidità relativa pomeridiana più contenuti e ventilazione costante da Nord-Est (Grecale/Tramontana) o brezze di risalita da Ponente/Libeccio.`,
    category: 'presila',
    categoryLabel: 'Presila & Microclima',
    date: '2026-09-18',
    publishedAt: 'Oggi, 09:30',
    authorOrSource: 'Osservatorio Meteorologico Casole Bruzio (ICASAL84)',
    badge: 'Approfondimento',
    badgeColor: 'blue',
    featured: true,
    relatedLocation: 'Casole Bruzio (Casali del Manco, CS)',
    tags: ['Microclima', 'Inversione Termica', 'Brezze Silane', 'Valle del Crati', 'PWS ICASAL84'],
    keyData: {
      temperatureTrend: 'Delta termico di -4.8°C nelle massime estive rispetto al fondovalle',
      rainAnomaly: 'Precipitazioni medie annue: ~920-1050 mm',
      snowLevel: 'Quota neve tipica invernale: tra 600m e 1000m'
    }
  },
  {
    id: 'news-invasi-sila-arvo-cecita',
    title: 'Stato degli Invasi Silani (Lago Cecita e Lago Arvo): Bilancio Idrico e Risorse Idroelettriche',
    summary: 'Monitoraggio idrologico dei bacini montani dopo i regimi pluviometrici 2021-2026: volumi invasati, falde acquifere e prospettive per le riserve della Calabria settentrionale.',
    content: `I grandi bacini idrici dell'Altopiano Silano — in particolare il Lago Cecita a 1143 m e il Lago Arvo a 1280 m s.l.m. — rappresentano il cuore pulsante delle risorse idriche e idroelettriche per l'intera provincia di Cosenza e per il versante ionico cosentino e crotonese.

L'analisi comparativa dei dati pluviometrici registrati dalla nostra stazione di Casole Bruzio e dai pluviometri d'alta quota evidenzia un andamento pluviometrico caratterizzato da marcata intermittenza: periodi prolungati di siccità primaverile-estiva alternati a brevi eventi precipitativi di forte intensità (fenomeni a carattere di nubifragio).

Grazie agli apporti nevosi invernali sui rilievi di Monte Botte Donato (1928 m) e Monte Curcio, lo svaso idrico ha mantenuto un volume operativo compatibile con la continuità ecologica dei fiumi Mucone e Neto, ma la persistenza di temperature superiori alla media storica trentennale (+1.2°C) continua ad accrescere il tasso di evapotraspirazione superficiale dei laghi montani.`,
    category: 'sila',
    categoryLabel: 'Sila & Invasi Idrici',
    date: '2026-09-16',
    publishedAt: '16 Settembre 2026',
    authorOrSource: 'Rete Idrografica & ARPACAL Centro Funzionale',
    sourceUrl: 'https://www.arpacal.it/',
    badge: 'Idrologia Sila',
    badgeColor: 'emerald',
    featured: true,
    relatedLocation: 'Altopiano della Sila Grande (Cecita, Arvo, Ampollino)',
    tags: ['Lago Cecita', 'Lago Arvo', 'Siccità', 'Invasi Idrici', 'Parco Nazionale della Sila'],
    keyData: {
      reservoirLevel: 'Capacità utile complessiva stimata al 68%',
      rainAnomaly: 'Precipitazioni cumulate 2025/2026: nella media stagionale',
      snowLevel: 'Fuso nivale completato a maggio'
    }
  },
  {
    id: 'news-anomalie-termiche-calabria',
    title: 'Trend delle Anomalie Termiche 2021-2026 in Calabria: Estati Prolungate e Notti Tropicali',
    summary: 'I dati consolidati della stazione di Casole Bruzio documentano l’aumento progressivo delle temperature medie e l’espansione del promontorio anticiclonico nordafricano.',
    content: `L'analisi della serie storica calibrata 2021-2026 della stazione meteorologica di Casole Bruzio conferma il trend di riscaldamento che interessa l'intero bacino del Mediterraneo centrale e la Calabria.

I rilievi registrati mostrano tre tratti caratterizzanti fondamentali:
1. Allungamento della stagione estiva meteorologica, che tende a protrarsi dalla seconda decade di giugno fino a quasi tutto il mese di settembre.
2. Innalzamento della temperatura massima assoluta registrata a Casole Bruzio (che ha toccato picchi superiori ai 36°C nelle ondate di calore sahariano più intense).
3. Aumento sensibile della temperatura media del Mar Tirreno e dello Jonio, con valori superficiali che in piena estate raggiungono frequentemente i 28-30°C.

Questo eccesso di calore latente immagazzinato nei mari che bagnano la Calabria funge da potente serbatoio energetico in caso di ingresso di saccature atlantiche fredde, amplificando il potenziale termodinamico per temporali violenti a fine estate e in autunno.`,
    category: 'clima',
    categoryLabel: 'Clima & Riscaldamento',
    date: '2026-09-12',
    publishedAt: '12 Settembre 2026',
    authorOrSource: 'ISAC-CNR / Archivio Clima Casole Bruzio',
    badge: 'Climatologia',
    badgeColor: 'purple',
    featured: false,
    relatedLocation: 'Calabria Centro-Settentrionale & Bacino del Mediterraneo',
    tags: ['Anomalie Termiche', 'Cambiamento Climatico', 'Mare Nostrum', 'Anticiclone Africano'],
    keyData: {
      temperatureTrend: '+1.6°C rispetto al trentennio climatologico 1981-2010',
      rainAnomaly: 'Numero giorni piovosi in calo, intensità per evento in aumento'
    }
  },
  {
    id: 'news-temporali-convettivi-presila',
    title: 'Temporali Convettivi di Fine Estate e Downburst: La Dinamica tra Tirreno e Presila',
    summary: 'Come l’orografia montuosa costiera e l’innesco termico pomeridiano generano forti rovesci localizzati e raffiche di vento discendenti.',
    content: `Nel territorio di Casole Bruzio e dei comuni limitrofi di Casali del Manco (Pedace, Serra Pedace, Trenta, Spezzano della Sila), i mesi tra fine agosto e ottobre vedono spesso lo sviluppo di imponenti formazioni cumuliformi pomeridiane.

Il meccanismo è noto ai meteorologi: l'aria caldo-umida sollevata dal riscaldamento della conca cosentina incontra il baluardo orografico della Sila. Il sollevamento forzato (effetto stau orografico) innesca potenti moti convettivi ascensionali che sfociano in rovesci di pioggia intensi, grandinate localizzate e improvvise raffiche di vento freddo in uscita dal temporale (downburst).

Il sistema di monitoraggio in tempo reale della stazione ICASAL84 permette di cogliere tempestivamente il brusco calo della pressione barometrica e l'impennata istantanea dell'umidità e della raffica di vento, offrendo al cittadino uno strumento preventivo di nowcasting cruciale.`,
    category: 'allerte',
    categoryLabel: 'Allerte & Nowcasting',
    date: '2026-09-08',
    publishedAt: '8 Settembre 2026',
    authorOrSource: 'Centro Funzionale Protezione Civile Calabria & PWS ICASAL84',
    sourceUrl: 'https://protezionecivilecalabria.it/',
    badge: 'Nowcasting',
    badgeColor: 'amber',
    featured: false,
    relatedLocation: 'Casole Bruzio, Casali del Manco, Spezzano della Sila',
    tags: ['Temporali', 'Downburst', 'Grandine', 'Protezione Civile', 'Stau'],
    keyData: {
      rainAnomaly: 'Picchi di rain rate registrati: fino a 85 mm/h in episodi temporaleschi',
      snowLevel: 'Zero termico estivo: oltre i 4200 metri'
    }
  },
  {
    id: 'news-agrometeo-ulivi-castagni',
    title: 'Agrometeo Presila: Impatto del Clima su Uliveti DOP Bruzio e Castagneti della Sila',
    summary: 'Andamento della maturazione delle olive, gestione dell’irrigazione di soccorso e salute dei boschi di castagno secolari lungo la fascia 600-900 m.',
    content: `L'agricoltura e la silvicoltura della Presila Cosentina sono strettamente legate alla variabilità atmosferica. Casole Bruzio si trova nella culla dell'olio extravergine di oliva Colline Cosentine / Bruzio DOP (cultivar Carolea, Dolce di Rossano e Roggianella).

Le temperature miti registrate a fine estate hanno favorito un regolare accrescimento delle drupe, limitando al contempo lo sviluppo della mosca olearia (Bactrocera oleae), che trova condizioni sfavorevoli quando le temperature superano i 31-33°C per più giorni consecutivi con bassa umidità.

Nei castagneti da frutto situati appena a monte dell'abitato (verso Magli, Spezzano e Camigliatello tra 750 e 1000 m), le precipitazioni di inizio mese hanno assicurato una buona imbibizione del terreno, promettendo un buon raccolto per la stagione autunnale delle castagne della Sila.`,
    category: 'agrometeo',
    categoryLabel: 'Agrometeo & Territorio',
    date: '2026-09-04',
    publishedAt: '4 Settembre 2026',
    authorOrSource: 'Servizio Agrometeorologico Regionale Calabria (ARSAC)',
    badge: 'Agricoltura & Boschi',
    badgeColor: 'emerald',
    featured: false,
    relatedLocation: 'Fascia collinare e montana Casali del Manco / Presila',
    tags: ['Olio Bruzio DOP', 'Castagne Sila', 'Agrometeo', 'Colline Cosentine', 'ARSAC'],
    keyData: {
      temperatureTrend: 'Escursioni termiche giornaliere favorevoli (12-15°C di delta)',
      rainAnomaly: 'Umidità fogliare mattutina media: 62%'
    }
  },
  {
    id: 'news-neve-inverno-sila-camigliatello',
    title: 'Inverno e Nevicate in Sila: Analisi della Quota Neve tra Monte Botte Donato e Casole',
    summary: 'Statistiche delle nevicate storiche 2021-2026: quando la neve raggiunge la collina di Casole Bruzio (650m) e la situazione degli impianti sciistici silani.',
    content: `La neve a Casole Bruzio è un evento suggestivo che ricorre principalmente durante le grandi irruzioni artiche o balcaniche (tramontana scura e configurazioni con depressione sullo Jonio).

Mentre a Camigliatello Silano (1270 m) e a Lorica (1315 m con piste fino a 1928 m di Botte Donato) il manto nevoso medio stagionale raggiunge accumuli consistenti (tra 80 cm e 220 cm cumulati), a Casole Bruzio la neve fa la sua comparsa con accumulo solitamente 1-3 volte a stagione, in corrispondenza di isoterme a 850 hPa inferiori a -4°C o -5°C e con precipitazioni intense sostenute da correnti nord-orientali.

L'archivio climatico della nostra stazione dimostra che gli episodi più significativi si verificano solitamente tra fine gennaio e la metà di marzo, spesso seguiti da rapide inversioni termiche che lasciano i rilievi innevati mentre la collina ritorna rapidamente sopra lo zero termico.`,
    category: 'sila',
    categoryLabel: 'Sila & Neve',
    date: '2026-08-28',
    publishedAt: '28 Agosto 2026',
    authorOrSource: 'Archivio Nivometrico Sila & Stazione Casole Bruzio',
    badge: 'Nivologia',
    badgeColor: 'blue',
    featured: false,
    relatedLocation: 'Altopiano Silano, Monte Botte Donato, Camigliatello, Casole Bruzio',
    tags: ['Neve Sila', 'Monte Botte Donato', 'Camigliatello', 'Sci', 'Inverno'],
    keyData: {
      snowLevel: 'Neve con accumulo a 650m in media 1-3 episodi/anno',
      temperatureTrend: 'Minima storica del quinquennio: -2.3°C registrata a gennaio'
    }
  },
  {
    id: 'news-teleconnessioni-ao-nao-calabria',
    title: 'Teleconnessioni Atmosferiche Autunno-Inverno: Gli Indici NAO e AO per il Sud Italia',
    summary: 'Cosa indicano le anomalie bariche del Nord Atlantico e dell’Oscillazione Artica per le precipitazioni e l’arrivo delle perturbazioni in Calabria.',
    content: `L'andamento stagionale delle piogge in Calabria è fortemente condizionato da due oscillazioni atmosferiche principali: la NAO (North Atlantic Oscillation) e l'AO (Arctic Oscillation).

Quando l'indice NAO è in fase negativa (NAO-), il flusso perturbato atlantico scende di latitudine, scavando profonde depressioni nel Golfo di Genova o nel Mar Tirreno (ciclogenesi mediterranea). In queste configurazioni, la Presila Cosentina e Casole Bruzio ricevono precipitazioni cospicue e prolungate, favorite dai venti di Libeccio e Scirocco carichi di umidità marittima.

Al contrario, con NAO positiva (NAO+), il treno di perturbazioni viaggia più a nord sull'Europa centrale, lasciando il Mediterraneo centrale sotto l'egida di vasti campi anticiclonici con tempo stabile e mitezza anomala in collina.`,
    category: 'clima',
    categoryLabel: 'Climatologia Globale',
    date: '2026-08-15',
    publishedAt: '15 Agosto 2026',
    authorOrSource: 'Centro Clima Mediterraneo & NOAA Climate Prediction Center',
    badge: 'Ricerca',
    badgeColor: 'purple',
    featured: false,
    relatedLocation: 'Bacino del Mediterraneo, Tirreno Meridionale e Jonio',
    tags: ['NAO', 'AO', 'ENSO', 'Circolazione Atlantica', 'Teleconnessioni'],
    keyData: {
      rainAnomaly: 'Massima correlazione pluviometrica per la Presila con NAO negativa'
    }
  }
];

export const OFFICIAL_WEATHER_SOURCES = [
  {
    name: 'Copernicus C3S / ECMWF Seasonal Outlook',
    description: 'Previsioni climatiche probabilistiche stagionali per l’Europa e il bacino del Mediterraneo, monitoraggio temperature marine e anomalie pluviometriche.',
    url: 'https://climate.copernicus.eu/',
    type: 'Centro Europeo ECMWF'
  },
  {
    name: 'NOAA - Climate Prediction Center (CPC)',
    description: 'Monitoraggio globale degli indici ENSO (El Niño / La Niña), oscillazioni teleconnettive NAO, AO, MJO e scenari globali a lungo raggio.',
    url: 'https://www.cpc.ncep.noaa.gov/',
    type: 'Centro Internazionale Clima'
  },
  {
    name: 'ARPACAL - Centro Funzionale Multirischi Calabria',
    description: 'Bollettini ufficiali di criticità idrogeologica, allerte meteo regionali e monitoraggio della rete idrografica e pluviometrica calabrese.',
    url: 'https://www.arpacal.it/',
    type: 'Istituzionale Regionale'
  },
  {
    name: 'Protezione Civile Regione Calabria',
    description: 'Messaggi di allerta per rischio meteo-idrogeologico, avvisi di condizioni meteorologiche avverse e piano di emergenza.',
    url: 'https://protezionecivilecalabria.it/',
    type: 'Protezione Civile'
  },
  {
    name: 'Weather Underground • Stazione ICASAL84',
    description: 'Feed in tempo reale, telemetria RapidFire ogni 30 secondi della stazione meteo di Casole Bruzio con archivio storico.',
    url: 'https://www.wunderground.com/dashboard/pws/ICASAL84',
    type: 'Stazione Live PWS'
  },
  {
    name: 'ISAC-CNR - Istituto di Scienze dell’Atmosfera e del Clima',
    description: 'Banca dati climatologica nazionale, anomalie termiche mensili e trend del riscaldamento climatico in Italia.',
    url: 'https://www.isac.cnr.it/',
    type: 'Ente di Ricerca'
  },
  {
    name: 'Aeronautica Militare - Servizio Meteorologico',
    description: 'Modelli previsionali ad alta risoluzione COSMO-IT, analisi sinottica e bollettini per il Mediterraneo centrale.',
    url: 'https://www.meteoam.it/',
    type: 'Servizio Nazionale'
  }
];
