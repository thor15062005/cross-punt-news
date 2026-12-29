// Previous editions, keyed by the women's race ID of the upcoming event.
type Edition = { year: number; channel: string; women?: string; men?: string; place?: string };

export const previousEditions: Record<number, Edition> = {
  18698: { year: 2025, channel: 'Play Sports', women: 'z7RbAUSYnDs', men: '6qTWHweJaSI' },
  18702: { year: 2025, channel: 'UCI', women: 'AyvxU1Ch8zM', men: 'x1n60-AW20A' },
  18704: { year: 2025, channel: 'UCI', women: '0ltVyx2pCH8', men: 'Gbp9cyaXUlU' },
  18706: { year: 2024, channel: 'UCI', women: 'QKspVAtYGmA', men: '4_01b1I2wjQ' },
  18711: { year: 2025, channel: 'Play Sports', women: 'kQtTI4niERg', men: 'ChPiiVpcUIw' },
  18717: { year: 2026, channel: 'X²O Badkamers Trofee', women: 'QEPeo5tM5Ak', men: 'JDcAjAC3zdo' },
  18722: { year: 2026, channel: 'Play Sports', women: 'oBaS98M_bDs', men: 'G2wC_pRoC_I' },
  18732: { year: 2026, channel: 'UCI', women: 'EBjO-euF70E', men: 'R-djBOp4oO8' },
  18809: { year: 2026, channel: 'UCI', women: 'uJHYaGWTA2w', men: 'Z06-dJoFqvs' },
  18820: { year: 2026, channel: 'UCI', women: '2zyH3mKGhvk', men: 'HzkKxbxVVZ0' },
  18826: { year: 2026, channel: 'UCI', women: 'GFXXzt5KRe8', men: 'ielIVuqoBdc', place: 'Hulst' },
  18833: { year: 2026, channel: 'X²O Badkamers Trofee', women: 'cJ2T-H1pKR8', men: 'YM_aCr2YcgM' },
  18842: { year: 2026, channel: 'X²O Badkamers Trofee', women: '6a93tbGzUaI', men: 'u2eh7_YqES0' },
  18733: { year: 2026, channel: 'Sporza', men: 'EShExWlESGs', place: 'Beringen' },
};
