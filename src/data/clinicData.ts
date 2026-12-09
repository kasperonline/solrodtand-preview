export type TreatmentCategory =
  | 'forebyggelse'
  | 'akut'
  | 'genopbygning'
  | 'aestetik'
  | 'boern';

export interface Treatment {
  id: string;
  title: string;
  category: TreatmentCategory;
  summary: string;
  description: string;
  priceHint?: string;
  priceItemId?: string;
  highlightNote?: string;
  urgent?: boolean;
}

export type PriceCategory =
  | 'faste'
  | 'fyldninger'
  | 'kroner'
  | 'behandling'
  | 'aestetik';

export interface PriceItem {
  id: string;
  name: string;
  price: number;
  priceDisplay: string;
  prefix: 'Kr.' | 'Fra kr.';
  category: PriceCategory;
}

export type StaffRoleGroup =
  | 'tandlaeger'
  | 'tandplejere'
  | 'klinikassistenter'
  | 'administration';

export interface StaffMember {
  id: string;
  name: string;
  role: string;
  group: StaffRoleGroup;
  photoPrimary?: string;
  photoHover?: string;
  initials: string;
}

export interface TimelineEntry {
  year: string;
  title: string;
  text: string;
}

export interface Review {
  id: string;
  author: string;
  source: string;
  quote: string;
  featured?: boolean;
}

export interface OpeningHour {
  day: string;
  dayIndex: number; // 1 = Mon ... 5 = Fri
  clinic: string;
  clinicOpen: [number, number];
  clinicClose: [number, number];
  phone: string;
  phoneOpen: [number, number];
  phoneClose: [number, number];
}

export const CLINIC_INFO = {
  name: 'Solrød Tandklinik',
  bookingUrl: 'https://patientportal.dentalsuite.dk/?Databaseid=900171',
  phoneDisplay: '56 14 10 88',
  phoneHref: 'tel:+4556141088',
  email: 'kontakt@soltand.dk',
  jobEmail: 'job@soltand.dk',
  addressLine1: 'Solrød Center 120, 1. sal',
  addressLine2: '2680 Solrød Strand',
  entranceNote:
    'Indgang på bagsiden af bygningen ved blomsterbutikken "De Kreative Tøser". Gratis 2-timers parkering lige ved døren. Elevator og let adgang for kørestolsbrugere.',
  facebookUrl: 'https://www.facebook.com/solroedtandklinik',
  instagramUrl: 'https://www.instagram.com/solrod_tandklinik/',
  mapsUrl:
    'https://www.google.com/maps/search/?api=1&query=Solr%C3%B8d+Center+120,+2680+Solr%C3%B8d+Strand',
};

export const OPENING_HOURS: OpeningHour[] = [
  {
    day: 'Mandag',
    dayIndex: 1,
    clinic: '08:00 - 17:00',
    clinicOpen: [8, 0],
    clinicClose: [17, 0],
    phone: '08:00 - 17:00',
    phoneOpen: [8, 0],
    phoneClose: [17, 0],
  },
  {
    day: 'Tirsdag',
    dayIndex: 2,
    clinic: '08:00 - 17:00',
    clinicOpen: [8, 0],
    clinicClose: [17, 0],
    phone: '08:00 - 17:00',
    phoneOpen: [8, 0],
    phoneClose: [17, 0],
  },
  {
    day: 'Onsdag',
    dayIndex: 3,
    clinic: '09:00 - 17:00',
    clinicOpen: [9, 0],
    clinicClose: [17, 0],
    phone: '08:00 - 16:00',
    phoneOpen: [8, 0],
    phoneClose: [16, 0],
  },
  {
    day: 'Torsdag',
    dayIndex: 4,
    clinic: '08:00 - 16:00',
    clinicOpen: [8, 0],
    clinicClose: [16, 0],
    phone: '08:00 - 16:00',
    phoneOpen: [8, 0],
    phoneClose: [16, 0],
  },
  {
    day: 'Fredag',
    dayIndex: 5,
    clinic: '08:00 - 14:30',
    clinicOpen: [8, 0],
    clinicClose: [14, 30],
    phone: '08:00 - 14:00',
    phoneOpen: [8, 0],
    phoneClose: [14, 0],
  },
];

export const TREATMENT_CATEGORIES: { id: 'alle' | TreatmentCategory; label: string }[] = [
  { id: 'alle', label: 'Alle behandlinger' },
  { id: 'forebyggelse', label: 'Forebyggelse' },
  { id: 'akut', label: 'Akut og tryghed' },
  { id: 'genopbygning', label: 'Genopbygning' },
  { id: 'aestetik', label: 'Æstetik og retning' },
  { id: 'boern', label: 'Børnetandpleje' },
];

export const TREATMENTS: Treatment[] = [
  {
    id: 'tandeftersyn',
    title: 'Tandeftersyn',
    category: 'forebyggelse',
    summary: 'Grundig undersøgelse af tænder, tandkød og slimhinde.',
    description:
      'Et tandeftersyn er en grundig undersøgelse af dine tænder, tandkød og slimhinde. Formålet er at opdage eventuelle sygdomstilstande i tide.',
    priceHint: '185,05 kr.',
    priceItemId: 'almindelig-undersoegelse',
  },
  {
    id: 'tandrensning',
    title: 'Tandrensning',
    category: 'forebyggelse',
    summary: 'Skånsom fjernelse af tandsten og belægninger.',
    description:
      'Foretages hyppigst af vores tandplejere og de af vores klinikassistenter med særlig uddannelse i dette. Ved en tandrensning fjernes tandsten og belægningerne på tænderne. Tandrensning er vigtig for at undgå tandkødsbetændelse.',
    priceHint: '231,59 kr.',
    priceItemId: 'almindelig-tandrensning',
  },
  {
    id: 'tandlaegeangst',
    title: 'Tandlægeangst',
    category: 'akut',
    summary: 'Rolige rammer og behandlere med særlig erfaring i tandlægeskræk.',
    description:
      'Lider du af tandlægeangst eller tandlægeskræk, så er det rigtig vigtigt, du fortæller os det, så vi kan hjælpe dig bedst muligt. Alle vores ansatte er virkelig dygtige til at tage sig af patienter med tandlægeskræk.',
    highlightNote: 'Vi fortæller altid roligt, hvad vi gør, inden vi begynder. Mulighed for lokalbedøvelse eller fuld narkose.',
  },
  {
    id: 'akutte-tandsmerter',
    title: 'Akutte tandsmerter',
    category: 'akut',
    summary: 'Hurtig hjælp ved pludselige smerter, huller eller revner.',
    description:
      'Tandsmerter kan komme pludseligt. De kan skyldes huller (caries), nervebetændelse, spalter i tanden (infraktioner) grundet store gamle fyldninger, eller på grund af et hårdt bid på eksempelvis en kerne.',
    priceHint: 'Fra 850,00 kr.',
    priceItemId: 'akut-smertebehandling',
    urgent: true,
    highlightNote: 'Ring på 56 14 10 88 i telefontiden, så finder vi hurtigst muligt en tid til dig.',
  },
  {
    id: 'tandskade',
    title: 'Tandskade',
    category: 'akut',
    summary: 'Kontakt os straks, hvis uheldet er ude.',
    description:
      'Skulle uheldet være ude, så skal du med det samme ringe til os indenfor vores telefonåbningstid eller skrive til os på vores kontaktmail. Så kontakter vi dig hurtigst muligt og får aftalt en tid med dig.',
    urgent: true,
    highlightNote: 'Hurtig indsats øger chancen for at bevare tanden bedst muligt.',
  },
  {
    id: 'plastfyldning',
    title: 'Plastfyldning',
    category: 'genopbygning',
    summary: 'Tandfarvet, holdbar reparation ved knækket tand eller caries.',
    description:
      'Plast er det materiale vi i dag oftest bruger til at reparere en knækket tand med, eller til at fylde i en tand med caries (hul i tanden). Plast er tandfarvet materiale, som holder i mange år.',
    priceHint: 'Fra 474,83 kr.',
    priceItemId: 'fyldning-fortand-1',
  },
  {
    id: 'rodbehandling',
    title: 'Rodbehandling',
    category: 'genopbygning',
    summary: 'Præcis behandling af nervebetændelse for at bevare tanden.',
    description:
      'Når et hul i en tand bliver dybt, risikerer man, at bakterierne finder vej ind i tandens nerve hvor der vil opstå nervebetændelse. Når det sker, begynder der en nedbrydningsproces af tandens nerve, og tanden vil med tiden dø. En tand med nervebetændelse behandles med en rodbehandling.',
    priceHint: 'Fra 4.300,00 kr.',
    priceItemId: 'rodbehandling',
  },
  {
    id: 'tandblegning',
    title: 'Tandblegning',
    category: 'aestetik',
    summary: 'Individuelt tilpassede blegeskinner og blegegel til hjemmebrug.',
    description:
      'Tænder vil i løbet af et liv tage farve, fra det vi udsætter dem for. Det være sig rygning, te, kaffe, rødvin mm. Disse misfarvninger kan fjernes med en tandblegning, som hos os foretages med individuelt tilpassede blegeskinner og blegegel til hjemmebrug.',
    priceHint: 'Fra 1.499,00 kr.',
    priceItemId: 'tandblegning-ekstern',
  },
  {
    id: 'tandregulering',
    title: 'Tandregulering',
    category: 'aestetik',
    summary: 'Usynlige bøjler (Invisalign) til skæve eller tætsiddende tænder.',
    description:
      'Har du en skæv fortand, eller sidder dine tænder i underkæben alt for tæt? På klinikken kan vi behandle mindre former for skævheder i tandsættet med såkaldte "usynlige bøjler" i løbet af forholdsvis kort tid.',
    priceHint: 'Fra 27.500,00 kr.',
    priceItemId: 'invisalign',
  },
  {
    id: 'kroner',
    title: 'Kroner',
    category: 'genopbygning',
    summary: 'Beskyttende, naturtro krone til svækkede eller skadede tænder.',
    description:
      'Når en tand er skadet, og skaden ikke kan repareres med almindelig plastbehandling (fyldning/plumpe), forsyner man tanden med en krone. Det er en slags beskyttende hætte, der ligner en naturlig tand, der sættes fast nedover den destruerede tand med en stærk cement.',
    priceHint: 'Fra 6.892,00 kr.',
    priceItemId: 'krone-standard',
  },
  {
    id: 'broer',
    title: 'Broer',
    category: 'genopbygning',
    summary: 'Fast erstatning af en manglende tand forankret på nabotænderne.',
    description:
      'Hvis man mangler en tand midt i en tandrække, har man mulighed for at få lavet en bro. Det er en sammenlodning af flere kroner som sættes ned over to nabotænder til den manglende tand. Det kræver at man også besliber på de to nabotænder, der skal fungere som bropiller.',
    priceHint: 'Fra 21.482,00 kr.',
    priceItemId: 'bro-3-led',
  },
  {
    id: 'implantater',
    title: 'Implantater',
    category: 'genopbygning',
    summary: 'Kunstig tandrod med krone uden at beslibe nabotænderne.',
    description:
      'Denne behandling er god, hvis man mangler en tand (eller flere) og man ikke ønsker at få beslebet på nabotænderne for at få fremstillet en bro. Et implantat er en skrue der fungerer som en kunstig tandrod, hvorpå en krone placeres.',
    priceHint: 'Fra 18.500,00 kr.',
    priceItemId: 'implantat-inkl-krone',
  },
  {
    id: 'parodontosebehandling',
    title: 'Parodontosebehandling',
    category: 'forebyggelse',
    summary: 'Specialiseret behandling udført af vores erfarne tandplejere.',
    description:
      'Parodontose opstår, når tandkødet igennem længere tid har været udsat for en betændelsestilstand, der er opstået på grund af bakteriebelægninger og tandsten på tænderne. Vores dygtige tandplejere er særligt uddannede til at behandle vores patienter med netop denne tilstand.',
    priceHint: '533,70 kr.',
    priceItemId: 'parodontoseundersoegelse',
  },
  {
    id: 'boernetandpleje',
    title: 'Børnetandpleje',
    category: 'boern',
    summary: 'Gratis tandpleje for børn under 18 år i samarbejde med Solrød Kommune.',
    description:
      'Vi har aftale med Solrød Kommune om at varetage tandbehandling og opretholdelse af sunde tandplejevaner hos børn bosat i kommunen. Tandpleje for børn under 18 år er gratis. Børn fra andre kommuner er også velkomne hos os.',
    priceHint: 'Gratis under 18 år',
    highlightNote: 'Aftale med Solrød Kommune, og børn fra andre kommuner er også hjerteligt velkomne.',
  },
];

export const PRICE_CATEGORIES: { id: 'alle' | PriceCategory; label: string }[] = [
  { id: 'alle', label: 'Alle ydelser' },
  { id: 'faste', label: 'Faste ydelser' },
  { id: 'fyldninger', label: 'Fyldninger' },
  { id: 'kroner', label: 'Kroner, broer og implantater' },
  { id: 'behandling', label: 'Behandling og bedøvelse' },
  { id: 'aestetik', label: 'Blegning og Invisalign' },
];

export const PRICE_LIST: PriceItem[] = [
  // Faste ydelser
  { id: 'almindelig-undersoegelse', name: 'Almindelig undersøgelse', price: 185.05, priceDisplay: '185,05', prefix: 'Kr.', category: 'faste' },
  { id: 'almindelig-tandrensning', name: 'Almindelig tandrensning', price: 231.59, priceDisplay: '231,59', prefix: 'Kr.', category: 'faste' },
  { id: 'individuel-forebyggende', name: 'Individuel forebyggende behandling', price: 183.69, priceDisplay: '183,69', prefix: 'Kr.', category: 'faste' },
  { id: 'roentgenbillede', name: 'Røntgenbillede', price: 168.98, priceDisplay: '168,98', prefix: 'Kr.', category: 'faste' },
  { id: 'bitewings', name: 'Bitewings (kindtandsrøntgen)', price: 236.3, priceDisplay: '236,30', prefix: 'Kr.', category: 'faste' },
  { id: 'parodontoseundersoegelse', name: 'Parodontoseundersøgelse', price: 533.7, priceDisplay: '533,70', prefix: 'Kr.', category: 'faste' },

  // Fyldninger
  { id: 'fyldning-stor-1', name: 'Fyldning stor kindtand, 1 flade', price: 1541.42, priceDisplay: '1.541,42', prefix: 'Fra kr.', category: 'fyldninger' },
  { id: 'fyldning-stor-2', name: 'Fyldning stor kindtand, 2 flader', price: 1926.52, priceDisplay: '1.926,52', prefix: 'Fra kr.', category: 'fyldninger' },
  { id: 'fyldning-stor-3', name: 'Fyldning stor kindtand, 3 flader', price: 2408.0, priceDisplay: '2.408,00', prefix: 'Fra kr.', category: 'fyldninger' },
  { id: 'fyldning-lille-1', name: 'Fyldning lille kindtand, 1 flade', price: 1254.0, priceDisplay: '1.254,00', prefix: 'Fra kr.', category: 'fyldninger' },
  { id: 'fyldning-lille-2', name: 'Fyldning lille kindtand, 2 flader', price: 1596.84, priceDisplay: '1.596,84', prefix: 'Fra kr.', category: 'fyldninger' },
  { id: 'fyldning-lille-3', name: 'Fyldning lille kindtand, 3 flader', price: 1929.0, priceDisplay: '1.929,00', prefix: 'Fra kr.', category: 'fyldninger' },
  { id: 'fyldning-fortand-1', name: 'Fyldning fortand, 1 flade', price: 474.83, priceDisplay: '474,83', prefix: 'Fra kr.', category: 'fyldninger' },
  { id: 'fyldning-fortand-2', name: 'Fyldning fortand, 2 flader', price: 1589.62, priceDisplay: '1.589,62', prefix: 'Fra kr.', category: 'fyldninger' },
  { id: 'fyldning-fortand-3', name: 'Fyldning fortand, 3 flader', price: 1859.0, priceDisplay: '1.859,00', prefix: 'Fra kr.', category: 'fyldninger' },
  { id: 'fyldning-fortand-4', name: 'Fyldning fortand, 4 flader', price: 2329.0, priceDisplay: '2.329,00', prefix: 'Fra kr.', category: 'fyldninger' },

  // Behandling og bedøvelse
  { id: 'rodbehandling', name: 'Rodbehandling inklusiv fyldning', price: 4300.0, priceDisplay: '4.300,00', prefix: 'Fra kr.', category: 'behandling' },
  { id: 'revision-rodbehandling', name: 'Revision af rodbehandling inklusiv fyldning', price: 4400.0, priceDisplay: '4.400,00', prefix: 'Fra kr.', category: 'behandling' },
  { id: 'akut-smertebehandling', name: 'Akut smertebehandling (akut opluk)', price: 850.0, priceDisplay: '850,00', prefix: 'Fra kr.', category: 'behandling' },
  { id: 'lokalbedoevelse', name: 'Lokalbedøvelse', price: 469.74, priceDisplay: '469,74', prefix: 'Fra kr.', category: 'behandling' },
  { id: 'fuld-narkose', name: 'Fuld narkose', price: 4000.0, priceDisplay: '4.000,00', prefix: 'Fra kr.', category: 'behandling' },
  { id: 'fjernelse-tand', name: 'Fjernelse af tand', price: 372.76, priceDisplay: '372,76', prefix: 'Fra kr.', category: 'behandling' },
  { id: 'fjernelse-visdomstand', name: 'Fjernelse af visdomstand ved operation', price: 3379.0, priceDisplay: '3.379,00', prefix: 'Fra kr.', category: 'behandling' },

  // Kroner, broer og implantater
  { id: 'krone-standard', name: 'Krone, standard', price: 6892.0, priceDisplay: '6.892,00', prefix: 'Fra kr.', category: 'kroner' },
  { id: 'krone-farveproeve', name: 'Krone med farveprøve og indmaling', price: 6992.0, priceDisplay: '6.992,00', prefix: 'Fra kr.', category: 'kroner' },
  { id: 'stoebt-opbygning', name: 'Støbt opbygning under krone', price: 2934.0, priceDisplay: '2.934,00', prefix: 'Fra kr.', category: 'kroner' },
  { id: 'plastisk-opbygning', name: 'Plastisk opbygning under krone', price: 849.0, priceDisplay: '849,00', prefix: 'Fra kr.', category: 'kroner' },
  { id: 'recementering', name: 'Recementering af tabt krone', price: 1349.0, priceDisplay: '1.349,00', prefix: 'Fra kr.', category: 'kroner' },
  { id: 'implantat-inkl-krone', name: 'Simpelt implantat inkl. krone', price: 18500.0, priceDisplay: '18.500,00', prefix: 'Fra kr.', category: 'kroner' },
  { id: 'bro-3-led', name: 'Simpel 3-leddet bro', price: 21482.0, priceDisplay: '21.482,00', prefix: 'Fra kr.', category: 'kroner' },

  // Blegning og Invisalign
  { id: 'tandblegning-ekstern', name: 'Tandblegning, ekstern', price: 3999.0, priceDisplay: '3.999,00', prefix: 'Fra kr.', category: 'aestetik' },
  { id: 'tandblegning-intern', name: 'Tandblegning, intern', price: 1499.0, priceDisplay: '1.499,00', prefix: 'Fra kr.', category: 'aestetik' },
  { id: 'invisalign', name: 'Tandretning med Invisalign', price: 27500.0, priceDisplay: '27.500,00', prefix: 'Fra kr.', category: 'aestetik' },
];

export const STAFF_GROUPS: { id: 'alle' | StaffRoleGroup; label: string }[] = [
  { id: 'alle', label: 'Hele teamet (15)' },
  { id: 'tandlaeger', label: 'Tandlæger' },
  { id: 'tandplejere', label: 'Tandplejere' },
  { id: 'klinikassistenter', label: 'Klinikassistenter' },
  { id: 'administration', label: 'Administration' },
];

export const STAFF_MEMBERS: StaffMember[] = [
  { id: 'soeren', name: 'Søren', role: 'Tandlæge og klinikejer', group: 'tandlaeger', photoPrimary: './assets/team/soeren-1.webp', photoHover: './assets/team/soeren-2.webp', initials: 'SR' },
  { id: 'dorte', name: 'Dorte', role: 'Tandlæge', group: 'tandlaeger', photoPrimary: './assets/team/dorte-1.webp', photoHover: './assets/team/dorte-2.webp', initials: 'DO' },
  { id: 'henrik', name: 'Henrik', role: 'Tandlæge', group: 'tandlaeger', photoPrimary: './assets/team/henrik-1.webp', photoHover: './assets/team/henrik-2.webp', initials: 'HE' },
  { id: 'sara', name: 'Sara', role: 'Tandlæge', group: 'tandlaeger', initials: 'SA' },
  { id: 'pia', name: 'Pia', role: 'Klinikadministrator', group: 'administration', photoPrimary: './assets/team/pia-1.webp', photoHover: './assets/team/pia-2.webp', initials: 'PI' },
  { id: 'mette', name: 'Mette', role: 'Tandplejer', group: 'tandplejere', photoPrimary: './assets/team/mette-1.webp', photoHover: './assets/team/mette-2.webp', initials: 'ME' },
  { id: 'maria', name: 'Maria', role: 'Tandplejer', group: 'tandplejere', photoPrimary: './assets/team/maria-1.webp', photoHover: './assets/team/maria-2.webp', initials: 'MA' },
  { id: 'camilla-t', name: 'Camilla', role: 'Tandplejer', group: 'tandplejere', photoPrimary: './assets/team/camilla-t-1.webp', initials: 'CA' },
  { id: 'anne-marie', name: 'Anne Marie', role: 'Klinikassistent', group: 'klinikassistenter', photoPrimary: './assets/team/anne-marie-1.webp', photoHover: './assets/team/anne-marie-2.webp', initials: 'AM' },
  { id: 'tine', name: 'Tine', role: 'Klinikassistent', group: 'klinikassistenter', photoPrimary: './assets/team/tine-1.webp', photoHover: './assets/team/tine-2.webp', initials: 'TI' },
  { id: 'gille', name: 'Gille', role: 'Klinikassistent', group: 'klinikassistenter', photoPrimary: './assets/team/gille-1.webp', photoHover: './assets/team/gille-2.webp', initials: 'GI' },
  { id: 'tenna', name: 'Tenna', role: 'Klinikassistent', group: 'klinikassistenter', photoPrimary: './assets/team/tenna-1.webp', photoHover: './assets/team/tenna-2.webp', initials: 'TE' },
  { id: 'luana', name: 'Luana', role: 'Klinikassistent', group: 'klinikassistenter', photoPrimary: './assets/team/luana-1.webp', photoHover: './assets/team/luana-2.webp', initials: 'LU' },
  { id: 'camilla-e', name: 'Camilla', role: 'Klinikassistent-elev', group: 'klinikassistenter', photoPrimary: './assets/team/camilla-e-1.webp', photoHover: './assets/team/camilla-e-2.webp', initials: 'CE' },
  { id: 'carina', name: 'Carina', role: 'Klinikassistent-elev', group: 'klinikassistenter', initials: 'CR' },
];

export const TIMELINE: TimelineEntry[] = [
  {
    year: '1963',
    title: 'Grundlagt i Solrød Landsby',
    text: 'Solrød Tandklinik blev grundlagt i 1963 af tandlæge Grethe Nielsen. Klinikken delte lokaler med Grethes mand Jens Nielsens lægepraksis ved siden af parrets private bolig.',
  },
  {
    year: '1988',
    title: 'Nyt kapitel under Lone Bro Madsen',
    text: 'Ved udgangen af 1988 overtog Lone Bro Madsen klinikken og videreførte den lokale forankring og høje faglighed i Solrød.',
  },
  {
    year: '1995',
    title: 'Indflytning i det tidligere apotek',
    text: 'Klinikken flyttede til adressen Solrød Strandvej 77 i bygningen, som tidligere havde huset byens apotek. Senere købte tandlæge Dorte Aaen sig også ind i klinikken.',
  },
  {
    year: '2020',
    title: 'Generationsskifte',
    text: 'Den 1. januar 2020 overtog tandlægerne Mellanie Vendt og Søren Ruf Larsen klinikken efter Lone Bro Madsen og Dorte Aaen.',
  },
  {
    year: '2021',
    title: 'Fremtidens rammer i Solrød Center',
    text: 'I januar 2021 flyttede klinikken 200 meter ned ad vejen til større, lyse og venlige lokaler i Solrød Center med elevator og let adgang for kørestolsbrugere. I dag er Søren Ruf Larsen eneejer af klinikken.',
  },
];

export const REVIEWS: Review[] = [
  {
    id: 'karina',
    author: 'Karina',
    source: 'Google',
    quote:
      'Super tandlægeklinik med skønt personale! Stor anbefaling fra en, der ellers ikke er så vild med tandlæger.',
    featured: true,
  },
  {
    id: 'bianca',
    author: 'Bianca',
    source: 'Google',
    quote:
      'En vidunderlig menneskelig og kompetent tandlægeklinik. Vores 9-årige datter blev hjerteligt velkommen og bedst behandlet her i en nødsituation, hvor hun havde en alvorlig tandinfektion og store smerter. Vi anbefaler fuldt ud denne tandlægeklinik og vil aldrig prøve en anden igen.',
    featured: true,
  },
  {
    id: 'per',
    author: 'Per',
    source: 'Google',
    quote:
      'Venlig og imødekommende behandling fra modtagelse i receptionen til afsluttet behandling. Professionel og grundig tandbehandling, hvor der er tid til at fortælle om behandlingsmuligheder og klinikkens anbefalinger. Særligt vil jeg fremhæve Maria for hendes grundige og tålmodige vejledning.',
    featured: true,
  },
  {
    id: 'anja',
    author: 'Anja',
    source: 'Google',
    quote:
      'Lider i den grad af "tandlægeskræk", men her er man i trygge hænder og man føler sig mødt i ens udfordringer. Kæmpe anbefaling herfra.',
  },
  {
    id: 'peter',
    author: 'Peter',
    source: 'Google',
    quote:
      'Ingen ventetid, kommer ind til den tid man har fået, får fortalt alt hvad de vil gøre inden de begynder, samt en god oplevelse, selv om det er hos tandlægen.',
  },
  {
    id: 'lars',
    author: 'Lars',
    source: 'Google',
    quote:
      'Flot klinik. Utroligt søde medarbejdere, og så får man god rådgivning, lige fra sekretær og til klinikassistenter og tandlæger. Jeg er meget tilfreds.',
  },
  {
    id: 'alek',
    author: 'Alek',
    source: 'Google',
    quote: 'Som altid var Mette sød og udførte sit arbejde til perfektion.',
  },
  {
    id: 'lene',
    author: 'Lene',
    source: 'Google',
    quote:
      'Venligt, smilende og imødekommende personale og meget professionel og serviceorienteret tandlægebehandling.',
  },
  {
    id: 'rafiq',
    author: 'Rafiq',
    source: 'Google',
    quote:
      'Den bedste klinik og tandlæge! Jeg og min familie går til tandlæge her og vi er mere end tilfredse.',
  },
];
