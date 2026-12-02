/**
 * Lista oficial de Unidades Básicas de Saúde (UBS / USF) de Imperatriz - MA.
 * Base: Departamento de Atenção Primária à Saúde / SEMUS Imperatriz.
 */
export interface UbsUnitInfo {
  id: string;
  name: string;
  zone: "Urbana" | "Rural";
  neighborhood: string;
  address?: string;
}

export const IMPERATRIZ_UBS_LIST: UbsUnitInfo[] = [
  { id: "itz-01", name: "UBS Maria das Graças Viana Silva (Cafeteira)", zone: "Urbana", neighborhood: "Cafeteira", address: "Av. Liberdade, s/n" },
  { id: "itz-02", name: "UBS Vila Lobão", zone: "Urbana", neighborhood: "Vila Lobão", address: "Rua Antônio de Miranda, s/n" },
  { id: "itz-03", name: "UBS Redenção II", zone: "Urbana", neighborhood: "Vila Redenção", address: "Rua Sálvio Dino, nº 691" },
  { id: "itz-04", name: "UBS Parque Amazonas", zone: "Urbana", neighborhood: "Parque das Palmeiras", address: "Rua do Sol, nº 09" },
  { id: "itz-05", name: "UBS Centro Novo (Zona Rural)", zone: "Rural", neighborhood: "Centro Novo", address: "Rua Bayma Júnior, s/n" },
  { id: "itz-06", name: "UBS Lagoa Verde (Zona Rural)", zone: "Rural", neighborhood: "Lagoa Verde", address: "Rua Castelo Branco, s/n" },
  { id: "itz-07", name: "UBS Coquelândia (Zona Rural)", zone: "Rural", neighborhood: "Coquelândia", address: "Av. João XXIII, s/n" },
  { id: "itz-08", name: "UBS Petrolina (Zona Rural)", zone: "Rural", neighborhood: "Povoado Petrolina" },
  { id: "itz-09", name: "UBS Olho d'Água dos Martins (Zona Rural)", zone: "Rural", neighborhood: "Olho d'Água dos Martins" },
  { id: "itz-10", name: "UBS Beira Rio", zone: "Urbana", neighborhood: "Beira Rio", address: "Rua Dom Pedro I, nº 26" },
  { id: "itz-11", name: "UBS Dr. Milton Lopes do Nascimento (Bacuri)", zone: "Urbana", neighborhood: "Bacuri", address: "Rua Leôncio Pires Dourado, nº 967" },
  { id: "itz-12", name: "UBS Caema", zone: "Urbana", neighborhood: "Caema", address: "Rua Projetada, nº 08" },
  { id: "itz-13", name: "UBS Bacuri I", zone: "Urbana", neighborhood: "Bacuri", address: "Rua Dom Pedro II, nº 1460" },
  { id: "itz-14", name: "UBS Ana Daves Neta Silva Sousa (Parque do Buriti)", zone: "Urbana", neighborhood: "Parque do Buriti", address: "Rua Dom Pedro II, s/n" },
  { id: "itz-15", name: "UBS São Salvador", zone: "Urbana", neighborhood: "Parque Anhanguera", address: "Rua Projetada B, nº 03" },
  { id: "itz-16", name: "UBS Vila Davi II", zone: "Urbana", neighborhood: "Vila Davi II", address: "Rua Cleber Rodrigues, s/n" },
  { id: "itz-17", name: "UBS Itamar Guará", zone: "Urbana", neighborhood: "Itamar Guará II", address: "Av. Principal, s/n" },
  { id: "itz-18", name: "UBS Prisional", zone: "Urbana", neighborhood: "Penitenciária Regional", address: "Rua da Prainha, s/n" },
  { id: "itz-19", name: "UBS Bom Jesus (Zona Rural)", zone: "Rural", neighborhood: "Bom Jesus", address: "Rua da Amizade, nº 30" },
  { id: "itz-20", name: "UBS Santa Lúcia", zone: "Urbana", neighborhood: "Parque Santa Lúcia", address: "Rua Esperança, nº 06" },
  { id: "itz-21", name: "UBS Camaçari", zone: "Urbana", neighborhood: "Camaçari", address: "Rua São Domingos, nº 382" },
  { id: "itz-22", name: "UBS Nova Vitória", zone: "Urbana", neighborhood: "Conjunto Nova Vitória", address: "Rua Coletora IV, s/n" },
  { id: "itz-23", name: "UBS Maria Aragão (Parque Alvorada / Vilinha)", zone: "Urbana", neighborhood: "Parque Alvorada", address: "Rua Colinas, s/n" },
  { id: "itz-24", name: "UBS Vila Nova", zone: "Urbana", neighborhood: "Vila Nova", address: "Rua São Sebastião, s/n" },
  { id: "itz-25", name: "UBS Vila Fiquene", zone: "Urbana", neighborhood: "Recanto Universitário", address: "Rua Estácio de Sá, s/n" },
  { id: "itz-26", name: "UBS Ayrton Senna", zone: "Urbana", neighborhood: "Vila Ayrton Senna", address: "Rua da Madeira, s/n" },
  { id: "itz-27", name: "UBS Sanharol", zone: "Urbana", neighborhood: "Parque Santa Lúcia", address: "Rua Humberto de Campos, nº 09" },
  { id: "itz-28", name: "UBS Santa Rita", zone: "Urbana", neighborhood: "Santa Rita", address: "Rua Miguel Baury, s/n" },
  { id: "itz-29", name: "UBS Vila Macedo", zone: "Urbana", neighborhood: "Parque São José", address: "Rua 17, nº 21" },
  { id: "itz-30", name: "UBS Nova Imperatriz", zone: "Urbana", neighborhood: "Nova Imperatriz", address: "Rua Sousa Lima, s/n" },
  { id: "itz-31", name: "UBS Três Poderes", zone: "Urbana", neighborhood: "Três Poderes", address: "Rua Sergipe, nº 31" },
  { id: "itz-32", name: "UBS Planalto", zone: "Urbana", neighborhood: "Conjunto Planalto", address: "Rua Ulisses Guimarães, s/n" },
  { id: "itz-33", name: "UBS São José", zone: "Urbana", neighborhood: "São José", address: "Rua São Domingos, s/n" },
  { id: "itz-34", name: "UBS Boca da Mata", zone: "Urbana", neighborhood: "Boca da Mata", address: "Av. JK, nº 1931" },
  { id: "itz-35", name: "UBS Santa Inês", zone: "Urbana", neighborhood: "Santa Inês", address: "Rua Portuguesa, nº 36" },
  { id: "itz-36", name: "UBS Bom Sucesso", zone: "Urbana", neighborhood: "Vila Mariana", address: "Rua Léo Franklin, s/n" },
  { id: "itz-37", name: "UBS Ouro Verde (Zona Rural)", zone: "Rural", neighborhood: "Ouro Verde", address: "Rua Isabel Cafeteira, nº 20" },
  { id: "itz-38", name: "UBS José Wanderley Rodrigues Batista (Sebastião Régis)", zone: "Urbana", neighborhood: "Residencial Sebastião Régis", address: "Av. Principal, s/n" },
  { id: "itz-39", name: "USF Canto da Serra", zone: "Urbana", neighborhood: "Residencial Canto da Serra", address: "Rua Seis, s/n" },
  { id: "itz-40", name: "UBS Vila Conceição I (Zona Rural)", zone: "Rural", neighborhood: "Vila Conceição", address: "Rua São Luís, nº 34" },
  { id: "itz-41", name: "UBS Vila Conceição II (Zona Rural)", zone: "Rural", neighborhood: "Vila Conceição II" },
  { id: "itz-42", name: "UBS Km 1700 (Zona Rural)", zone: "Rural", neighborhood: "Povoado Km 1700" },
  { id: "itz-43", name: "USF Centro", zone: "Urbana", neighborhood: "Centro", address: "Rua Simplício Moreira, s/n" },
  { id: "itz-44", name: "USF Assistencial Docente I", zone: "Urbana", neighborhood: "Maranhão Novo", address: "Rua Barão do Rio Branco, nº 100" },
  { id: "itz-45", name: "USF Assistencial Docente II", zone: "Urbana", neighborhood: "Dom Afonso Felipe (UFMA)", address: "Rua da UFMA, s/n" },
];

