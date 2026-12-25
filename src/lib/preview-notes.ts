type Story = { title: string; lead: string; angle: string };
type Preview = { source: string; women: Story; men: Story };

const worldCup = 'https://www.ucicyclocrossworldcup.com/nl/kalender/2026-2027/';
const superprestige = 'https://www.superprestigecyclocross.be/nl/kalender/2026-2027/';

// Each pair is keyed by the women's race ID from the calendar.
export const previewNotes: Record<number, Preview> = {
  18698: {
    source: superprestige + 'heusden-zolder',
    women: {
      title: 'Van der Heijden en Van Alphen beginnen de kerstcross op gelijke hoogte',
      lead: 'Na vijf manches delen Inge van der Heijden en Aniek van Alphen met 65 punten de kop van de Superprestige. Op en rond Circuit Zolder krijgt hun duel een verrassende derde partij. Amandine Fouquenet won hier vorig jaar en staat opnieuw op de deelnemerslijst.',
      angle: 'De snelle aanloop maakt de positie voor de eerste bocht belangrijk. Wie op het asfalt een gaatje laat vallen, betaalt bij elke versnelling opnieuw. Voor Van der Heijden en Van Alphen telt ook de plaats van hun rechtstreekse concurrente. Zelfs als Fouquenet de kerstcross wint, kan de strijd om de leiding achter haar beslist worden.',
    },
    men: {
      title: 'Wyseure verdedigt zeven punten voorsprong op Circuit Zolder',
      lead: 'Joran Wyseure arriveert in Heusden-Zolder met 65 punten. Kevin Kuhn volgt op zeven punten, Felipe Orts op negen. Vooral voor Orts biedt de kerstcross een kans om het verschil te verkleinen. Hij staat net als Wyseure op de deelnemerslijst.',
      angle: 'Op de brede stukken van het circuit kan een achtervolger even uit de wind zitten. Zodra het tempo in de bochten breekt, telt vooral hoe snel hij weer op gang komt. Let op de renners die op het asfalt naar voren schuiven zonder zelf de hele groep op sleeptouw te nemen.',
    },
  },
  18702: {
    source: worldCup + 'gavere-4',
    women: {
      title: 'Casasola verdedigt haar ruime voorsprong op het zware parcours van Gavere',
      lead: 'Sara Casasola won vier van de eerste vijf wereldbekermanches. Na Koksijde bedraagt haar voorsprong op Lucinda Brand 58 punten. In Gavere keert Brand terug naar de plek waar ze vorig jaar won. Beide rensters staan op de deelnemerslijst.',
      angle: 'Brand heeft er baat bij om de wedstrijd vroeg hard te maken. Casasola kan een aanval laten lopen als ze de schade beperkt. Kijk vooral naar de laatste klim van elke ronde. Daar wordt duidelijk wie na een zware passage nog genoeg over heeft om opnieuw te versnellen.',
    },
    men: {
      title: 'Van der Poel jaagt in Gavere op zijn derde wereldbekerzege op rij',
      lead: 'Na zijn zeges in Antwerpen en Koksijde staat Mathieu van der Poel voor een andere opdracht. In Gavere moet de winnaar van vorig jaar zijn inspanning over een zwaar parcours verdelen. Ook Wout van Aert, Thibau Nys en Tibor Del Grosso staan op de deelnemerslijst.',
      angle: 'Michael Vanthourenhout leidt de Wereldbeker met 130 punten. Achter hem scheidt één punt Cameron Mason en Del Grosso. Een aanval van Van der Poel kan de groep uit elkaar trekken, maar voor de achtervolgers blijft elke plaats tellen. Wie blijft er op de klim in het spoor van de leider?',
    },
  },
  18704: {
    source: worldCup + 'namur-5',
    women: {
      title: 'De schuine kant in Namen stelt Brand en Casasola op de proef',
      lead: 'Een dag na Gavere wacht de vrouwen de Citadel van Namen. Lucinda Brand won hier vorig jaar. Samen met Sara Casasola en Puck Pieterse staat ze op de deelnemerslijst voor een cross die de rensters voortdurend van ritme laat wisselen.',
      angle: 'Op de schuine kant kan een kleine stuurcorrectie het verschil maken tussen doorrijden en afstappen. Wie te laag uitkomt, moet opnieuw hoogte winnen. Let op de lijn die de kopgroep daar kiest en op de afstand die de rensters bij het uitkomen van de passage meenemen naar de volgende klim.',
    },
    men: {
      title: 'Nys en Del Grosso krijgen op de Citadel weinig tijd om te herstellen',
      lead: 'De mannen trekken van Gavere naar Namen voor de tweede wereldbekercross in twee dagen. Thibau Nys en Tibor Del Grosso staan op de deelnemerslijst. De steile stroken op de Citadel maken het lastig om een vroege inspanning later goed te maken.',
      angle: 'Op de kasseien kan de kopgroep een achtervolger op afstand houden. Op de schuine kant kan diezelfde renner met een betere lijn weer aansluiten. De vraag is wie op de laatste klim nog kan versnellen nadat hij de hele middag zijn evenwicht en tempo heeft moeten bewaken.',
    },
  },
  18706: {
    source: worldCup + 'besancon-2',
    women: {
      title: 'Besançon keert terug met een kans voor de Franse rensters',
      lead: 'Na een jaar afwezigheid staat Besançon weer op de wereldbekerkalender. Fem van Empel won er in 2024. Deze keer staan onder anderen Amandine Fouquenet, Lucinda Brand en Sara Casasola op de deelnemerslijst.',
      angle: 'De Franse manche volgt twee dagen na Namen. Voor Fouquenet is het een kans om voor eigen publiek het tempo te bepalen. Een vroege aanval dwingt haar concurrenten om te kiezen tussen meteen reageren en wachten tot de kopgroep weer samenkomt.',
    },
    men: {
      title: 'Wie neemt in Besançon het initiatief na twee zware kerstcrossen?',
      lead: 'De Wereldbeker keert terug naar de Franse stad waar Mathieu van der Poel in 2024 won. Thibau Nys, Tibor Del Grosso en Joris Nieuwenhuis staan op de deelnemerslijst voor de derde wereldbekermanche in vier dagen.',
      angle: 'De eerste ronde kan al verraden wie de inspanningen van Gavere en Namen het best heeft verteerd. Een renner die een versnelling laat lopen, moet daarna zelf het gat dichten. Voor de achtervolgers is het zaak elkaar snel af te lossen en de koploper geen vrije baan te geven.',
    },
  },
  18711: {
    source: superprestige + 'diegem',
    women: {
      title: 'De avondcross in Diegem opent de strijd om de laatste punten',
      lead: 'In Diegem rijden de vrouwen onder kunstlicht de voorlaatste Superprestige van het seizoen. Puck Pieterse won de vorige editie. Voor de rensters die nog voor het klassement rijden, is dit de laatste kans om vóór Gullegem een buffer op te bouwen.',
      angle: 'In het donker is het moeilijker om in te schatten hoe snel een bocht dichterbij komt. Wie als eerste een technische passage inrijdt, kan de eigen lijn kiezen. Een achtervolgster ziet pas later waar de kopvrouw remt en moet soms een extra versnelling plaatsen om terug te komen.',
    },
    men: {
      title: 'Diegem zet de Superprestige onder hoogspanning voor de finale',
      lead: 'De mannen rijden in Diegem de laatste Superprestige van het kalenderjaar. Tibor Del Grosso won vorig jaar in Diegem. De punten van deze zevende manche bepalen met welke voorsprong de klassementsleider naar Gullegem vertrekt.',
      angle: 'De strijd om de beste positie begint al voor de eerste bocht. In een lange rij kan de laatste renner na elke hindernis een paar meter verliezen. Wie de sprong naar de kopgroep wil maken, heeft er baat bij om dat vóór de technische passages te doen.',
    },
  },
  18717: {
    source: 'https://gpsvennys.be/programma/',
    women: {
      title: 'In Baal telt voor de vrouwen elke seconde vanaf de eerste ronde',
      lead: 'De GP Sven Nys opent het nieuwe jaar met de zesde manche van de X2O Trofee. Lucinda Brand won de vorige nieuwjaarscross. In dit tijdsklassement kan een renster ook zonder dagzege een goede zaak doen.',
      angle: 'De eerste ronde kan al een keuze afdwingen. Als een concurrente voor het klassement wegrijdt, is wachten op een eindsprint riskant. Een achtervolgster die het verschil tot enkele seconden beperkt, houdt haar kansen voor de laatste twee manches intact.',
    },
    men: {
      title: 'De GP Sven Nys biedt de achtervolgers een kans om tijd terug te pakken',
      lead: 'Op nieuwjaarsdag krijgen de mannen in Baal de eerste van drie resterende kansen om hun positie in de X2O Trofee te verbeteren. Mathieu van der Poel won hier een jaar geleden. In de strijd om het klassement telt vooral de afstand tussen de rivalen aan de finish.',
      angle: 'Een renner die de kopgroep moet lossen, heeft weinig aan een sprint om de vierde plaats als zijn concurrent al een halve minuut eerder binnen is. Kijk daarom ook naar de samenwerking achter de kop. Daar kan de strijd om de eindzege kantelen.',
    },
  },
  18722: {
    source: superprestige + 'Gullegem',
    women: {
      title: 'Gullegem beslist voor het eerst over de Superprestige bij de vrouwen',
      lead: 'De vrouwen krijgen in Gullegem hun laatste kans om punten te verdienen. Amandine Fouquenet won de vorige editie. Voor de klassementsrensters is de vraag hoeveel speelruimte ze na de avondcross in Diegem nog hebben.',
      angle: 'De leidster kan haar dichtste achtervolgster in het vizier houden. Wie punten moet goedmaken, heeft juist baat bij een wedstrijd waarin de groep uit elkaar valt. Een derde renster die tussen beide rivalen finisht, kan het puntenverschil vergroten.',
    },
    men: {
      title: 'De laatste punten liggen in Gullegem voor het oprapen',
      lead: 'De Superprestige eindigt dit seizoen voor het eerst in Gullegem. Niels Vandeputte won de vorige editie. Voor de mannen die nog voor de eindzege strijden, is de laatste manche ook de laatste kans om een achterstand weg te werken.',
      angle: 'Een klassementsleider die in de slotronde op de tweede plaats rijdt, hoeft niet altijd achter de winnaar aan. De positie van zijn uitdager kan belangrijker zijn. Let op wie het tempo maakt wanneer de renners voor de laatste keer de finish passeren.',
    },
  },
  18732: {
    source: worldCup + 'zonhoven-4',
    women: {
      title: 'De Kuil in Zonhoven beloont de renster die haar snelheid vasthoudt',
      lead: 'Ceylin del Carmen Alvarado won in januari 2026 in Zonhoven. De negende wereldbekermanche draait opnieuw om de zandpassages in De Kuil. Een goede afdaling levert pas iets op als de renster ook vlot uit het zand raakt.',
      angle: 'Kijk hoe ver de rensters doorrijden voordat ze afstappen. Wie op tijd begint te lopen, kan sneller boven zijn dan een concurrente die te lang in het zadel blijft. De eerste meters na het zand zijn dan een mooi moment om een aanval te plaatsen.',
    },
    men: {
      title: 'In Zonhoven kan een verkeerde lijn in het zand een hele ronde kosten',
      lead: 'De mannen trekken voor de negende wereldbekermanche naar De Kuil. Mathieu van der Poel won hier vorig seizoen. Het zand biedt een aanvaller kansen, maar kan een koploper ook in één beweging tot stilstand brengen.',
      angle: 'Een diep spoor lijkt op het eerste gezicht de veiligste keuze. Wanneer het voorwiel zich vastzet, moet de renner zijn snelheid opnieuw opbouwen. Let op de verschillen tussen de eerste en laatste ronde. De snelste lijn kan onderweg veranderen.',
    },
  },
  18733: {
    source: 'https://www.belgiancycling.be/disciplines/veldrijden/belgische-kampioenschappen/bk-veldrijden-elite-u23-juniors-u17',
    women: {
      title: 'Brouwers en Franck krijgen in Bilzen een gedeelde titelstrijd',
      lead: 'Julie Brouwers en Alicia Franck staan op de voorlopige elitelijst voor het BK in Bilzen. De vrouwen rijden op zaterdag samen met de beloften en de rensters van elite 2. In één wedstrijd worden drie titels verdeeld.',
      angle: 'De rensters aan de kop kunnen dus voor verschillende truien strijden. Wie de Belgische driekleur bij de elite wil pakken, moet weten welke concurrentes voor dezelfde titel rijden. Een aanval van een belofte kan de wedstrijd openbreken, ook als zij voor een andere titel in aanmerking komt.',
    },
    men: {
      title: 'Nys, Van Aert en Vanthourenhout op de voorlopige BK-lijst',
      lead: 'In Bilzen strijden de elitemannen op zondag om de Belgische driekleur. Thibau Nys, Wout van Aert en Michael Vanthourenhout staan op de voorlopige deelnemerslijst. Ook Joran Wyseure en Laurens Sweeck zijn ingeschreven.',
      angle: 'Op een kampioenschap kan niemand een mindere dag later nog goedmaken. Dat maakt het interessant om te volgen wie de wedstrijd vroeg openbreekt. Als de favorieten naar elkaar blijven kijken, kan een aanvaller met een kleine voorsprong de slotronde ingaan.',
    },
  },
  18809: {
    source: worldCup + 'benidorm-4',
    women: {
      title: 'Aan de Costa Blanca wordt de eerste bocht belangrijk voor de vrouwen',
      lead: 'De tiende wereldbekermanche brengt de vrouwen naar Benidorm. Lucinda Brand won hier in 2026. Met nog twee manches na de Spaanse cross wordt elke plaats in de top van het klassement kostbaar.',
      angle: 'Op een snel parcours is het lastig om een gat in je eentje te dichten. Een renster die achteraan de kopgroep zit, moet na elke bocht harder versnellen. Wie de laatste ronde vooraan begint, kan haar concurrentes dwingen om de lange weg buitenom te kiezen.',
    },
    men: {
      title: 'In Benidorm begint de laatste rechte lijn van de Wereldbeker',
      lead: 'De mannen rijden in Spanje hun tiende wereldbekermanche. Mathieu van der Poel won de vorige editie. Na Benidorm volgen alleen nog Hamme en Hoogerheide, op twee opeenvolgende dagen.',
      angle: 'Op de snelle stroken kan een kleine groep tot diep in de wedstrijd samenblijven. Wie een sprint wil vermijden, moet het verschil maken vóór zijn concurrenten zich op de laatste bochten kunnen richten. Een vroege versnelling kan de beste sprinters al op achterstand zetten.',
    },
  },
  18814: {
    source: worldCup + 'hamme',
    women: {
      title: 'De vrouwen schrijven het eerste wereldbekerhoofdstuk in Hamme',
      lead: 'Hamme maakt zijn debuut in de Wereldbeker met een nieuw parcours rond de Mirabrug. De vrouwen krijgen één dag voor de finale in Hoogerheide een parcours waarvoor ze weinig ervaring uit vorige edities kunnen meenemen.',
      angle: 'Wie tijdens de verkenning een betere lijn vindt, kan die in de eerste ronde al benutten. Voor de klassementsleidster is het belangrijk om de wedstrijd te blijven lezen. Een fout op een onbekende passage kan haar dwingen om de rest van de middag in de achtervolging te rijden.',
    },
    men: {
      title: 'Hamme wordt de laatste test voor de wereldbekerfinale',
      lead: 'De mannen ontdekken rond de Mirabrug een nieuwe wereldbekercross. Hamme is de voorlaatste manche van het seizoen. Minder dan een dag later valt in Hoogerheide de beslissing over de eindzege.',
      angle: 'De uitdager kan vandaag al druk zetten door de eerste ronde hard te maken. De leider moet beslissen of hij zelf reageert of de achtervolging aan anderen overlaat. Een lange jacht kan ook morgen nog in de benen zitten.',
    },
  },
  18820: {
    source: worldCup + 'hoogerheide-6',
    women: {
      title: 'Hoogerheide brengt de laatste puntenstrijd bij de vrouwen',
      lead: 'De twaalfde wereldbekermanche sluit het seizoen af. Puck Pieterse won in 2026 in Hoogerheide. De vrouwen komen rechtstreeks van Hamme, waar ze gisteren de voorlaatste punten konden verdienen.',
      angle: 'Een achtervolgster die nog plaatsen moet goedmaken, heeft weinig aan een afwachtende koers. Ze kan het tempo opvoeren en proberen andere rensters tussen zichzelf en haar rivale te krijgen. Voor de eindstand is ook de volgorde achter de dagwinnares van belang.',
    },
    men: {
      title: 'In Hoogerheide telt ook de strijd achter de winnaar',
      lead: 'De mannen sluiten de Wereldbeker af in Nederland. Mathieu van der Poel won de vorige editie in Hoogerheide. De finale is de laatste gelegenheid om de rangorde van de eerste elf manches te veranderen.',
      angle: 'De renner die voor de eindzege rijdt, moet soms de strijd om de dagzege laten gaan. Een rechtstreekse concurrent die nog in zijn wiel zit, kan een groter gevaar vormen. Let op de positie van de klassementsrenners bij het ingaan van de laatste ronde.',
    },
  },
  18826: {
    source: 'https://www.ostend2027.com/nl/programma',
    women: {
      title: 'De elitevrouwen strijden in Oostende om de regenboogtrui',
      lead: 'Op zaterdag staat de wereldtitel bij de vrouwen op het spel. Oostende ontvangt het WK op en rond de Wellingtonrenbaan. Zes dagen na de wereldbekerfinale gaat de strijd om de regenboogtrui van start.',
      angle: 'Op een kampioenschap is er geen volgende manche om een gemiste aanval recht te zetten. Wie vroeg solo gaat, moet haar voorsprong op eigen kracht verdedigen. Een groep die goed samenwerkt, kan die voorsprong snel wegwerken. De vraag is wie bereid is om het meeste werk te doen.',
    },
    men: {
      title: 'De mannen sluiten het WK in Oostende af met de strijd om de wereldtitel',
      lead: 'De elitemannen rijden zondag de laatste wedstrijd van het WK. De passages op de Wellingtonrenbaan hebben dan al twee wedstrijddagen achter de rug. Een lijn die vrijdag nog snel was, kan bij de start van de mannenwedstrijd veranderd zijn.',
      angle: 'Het is de moeite waard om te volgen hoe de favorieten de eerste ronde gebruiken. Wie meteen de leiding neemt, ontdekt als eerste welke sporen nog berijdbaar zijn. Een uitdager in het wiel ziet waar de koploper tijd verliest en kan daar later zijn aanval plaatsen.',
    },
  },
  18833: {
    source: 'https://www.krawatencross.be/sportief/parcours',
    women: {
      title: 'Meer dan een kilometer zand wacht de vrouwen in Lille',
      lead: 'De Krawatencross is de voorlaatste manche van de X2O Trofee. Van de 2.930 meter die de organisator voor één ronde opgeeft, bestaat 1.040 meter uit zand. Daar kan een klein technisch verschil uitgroeien tot een stevige tijdswinst.',
      angle: 'Wie te snel het zand inrijdt, kan de controle over haar voorwiel verliezen. Wie te vroeg afremt, moet langer lopen. Op de bosweg en het gras daarna krijgt een achtervolgster de kans om haar verlies weer goed te maken.',
    },
    men: {
      title: 'In Lille kan een goede zandpassage het klassement openbreken',
      lead: 'De mannen krijgen in de Krawatencross ruim een kilometer zand per ronde voorgeschoteld. Na Lille volgt alleen nog Brussel. Een renner die een achterstand in het tijdsklassement wil wegwerken, kan dus beter vandaag al aanvallen.',
      angle: 'Een voorsprong op het zand is pas waardevol als de koploper die op de snellere stroken kan vasthouden. De 880 meter bosweg per ronde biedt achtervolgers ruimte om elkaar af te lossen. Daar wordt duidelijk of een solorenner echt weg is.',
    },
  },
  18842: {
    source: 'https://universitiescyclocross.be/nl/programma/',
    women: {
      title: 'In Brussel valt de beslissing in de X2O Trofee bij de vrouwen',
      lead: 'De Brussels Universities Cyclocross is de achtste en laatste manche van de X2O Trofee. De vrouwen krijgen op de Brusselse campus nog één kans om de achterstand uit de vorige zeven wedstrijden goed te maken.',
      angle: 'De klok kan de strijd om de eindzege anders laten verlopen dan de strijd om de dagzege. Wie een achterstand moet wegwerken, heeft een voorsprong aan de finish nodig die groot genoeg is om de rivale in het klassement voorbij te gaan. Een korte sprintzege kan daarvoor te weinig opleveren.',
    },
    men: {
      title: 'Een laatste tijdsduel op de Brusselse campus',
      lead: 'De mannen sluiten de X2O Trofee af in Brussel. De tijden van de vorige zeven manches vormen het vertrekpunt. Een renner die als eerste over de finish komt, kan nog altijd een concurrent voor zich zien eindigen in het klassement.',
      angle: 'Voor de leider telt de afstand tot de dichtste achtervolger. Als die aanvalt, kan hij een ploeggenoot of een andere concurrent gebruiken om het gat te dichten. Zodra de laatste ronde begint, is er weinig ruimte meer om de samenwerking op gang te brengen.',
    },
  },
};
