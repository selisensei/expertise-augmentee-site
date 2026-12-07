// Généré depuis donnees.json : ne pas modifier à la main.
window.EA_DONNEES = {
  "meta": {
    "verifie_le": "2026-12-06",
    "verifie_le_texte": "6 décembre 2026",
    "note": "Source unique des constantes du site. Après modification, régénérer donnees.js (voir LISEZMOI.md)."
  },
  "constantes": {
    "bce_refi_2025_s1": {
      "libelle": "Taux de refinancement BCE en vigueur au 1er janvier 2025 (référence du 1er semestre 2025)",
      "valeur": 3.15,
      "unite": "%",
      "precision": "Taux des opérations principales de refinancement, en vigueur depuis le 18 décembre 2024.",
      "source_url": "https://www.ecb.europa.eu/stats/policy_and_exchange_rates/key_ecb_interest_rates/html/index.en.html",
      "source_titre": "BCE, Key ECB interest rates",
      "verifie_le": "2026-12-06"
    },
    "bce_refi_2025_s2": {
      "libelle": "Taux de refinancement BCE en vigueur au 1er juillet 2025 (référence du 2e semestre 2025)",
      "valeur": 2.15,
      "unite": "%",
      "precision": "En vigueur depuis le 11 juin 2025.",
      "source_url": "https://www.ecb.europa.eu/stats/policy_and_exchange_rates/key_ecb_interest_rates/html/index.en.html",
      "source_titre": "BCE, Key ECB interest rates",
      "verifie_le": "2026-12-06"
    },
    "bce_refi_2026_s1": {
      "libelle": "Taux de refinancement BCE en vigueur au 1er janvier 2026 (référence du 1er semestre 2026)",
      "valeur": 2.15,
      "unite": "%",
      "precision": "Taux de pénalités correspondant : 12,15 %.",
      "source_url": "https://entreprendre.service-public.gouv.fr/vosdroits/F23211",
      "source_titre": "Entreprendre.Service-Public, Délais de paiement entre professionnels et pénalités de retard",
      "verifie_le": "2026-12-06"
    },
    "bce_refi_2026_s2": {
      "libelle": "Taux de refinancement BCE en vigueur au 1er juillet 2026 (référence du 2e semestre 2026)",
      "valeur": 2.4,
      "unite": "%",
      "precision": "En vigueur depuis le 17 juin 2026. Taux de pénalités correspondant : 12,40 %.",
      "source_url": "https://entreprendre.service-public.gouv.fr/vosdroits/F23211",
      "source_titre": "Entreprendre.Service-Public, Délais de paiement entre professionnels et pénalités de retard",
      "verifie_le": "2026-12-06"
    },
    "bce_refi_dernier": {
      "libelle": "Dernier taux de refinancement BCE publié",
      "valeur": 2.65,
      "unite": "%",
      "depuis": "2026-09-16",
      "precision": "En vigueur depuis le 16 septembre 2026. Il ne deviendra la référence du 1er semestre 2027 que s’il est toujours en vigueur au 1er janvier 2027.",
      "source_url": "https://www.ecb.europa.eu/stats/policy_and_exchange_rates/key_ecb_interest_rates/html/index.en.html",
      "source_titre": "BCE, Key ECB interest rates",
      "verifie_le": "2026-12-06"
    },
    "majoration_points": {
      "libelle": "Majoration du taux BCE pour le taux légal des pénalités (à défaut de clause contraire)",
      "valeur": 10,
      "unite": "points",
      "source_url": "https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000038414392",
      "source_titre": "Légifrance, Code de commerce, article L441-10",
      "verifie_le": "2026-12-06"
    },
    "plancher_multiple_taux_legal": {
      "libelle": "Plancher d’un taux contractuel : multiple du taux de l’intérêt légal",
      "valeur": 3,
      "unite": "fois",
      "source_url": "https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000038414392",
      "source_titre": "Légifrance, Code de commerce, article L441-10",
      "verifie_le": "2026-12-06"
    },
    "taux_legal_pro_2026_s1": {
      "libelle": "Taux de l’intérêt légal, 1er semestre 2026, créancier professionnel (« autres cas »)",
      "valeur": 2.62,
      "unite": "%",
      "source_url": "https://www.service-public.gouv.fr/particuliers/vosdroits/F783",
      "source_titre": "Service-Public, Taux de l’intérêt légal",
      "verifie_le": "2026-12-06"
    },
    "taux_legal_pro_2026_s2": {
      "libelle": "Taux de l’intérêt légal, 2e semestre 2026, créancier professionnel (« autres cas »)",
      "valeur": 2.75,
      "unite": "%",
      "precision": "Plancher d’un taux contractuel : 3 × 2,75 % = 8,25 %.",
      "source_url": "https://www.service-public.gouv.fr/particuliers/vosdroits/F783",
      "source_titre": "Service-Public, Taux de l’intérêt légal",
      "verifie_le": "2026-12-06"
    },
    "indemnite_forfaitaire": {
      "libelle": "Indemnité forfaitaire pour frais de recouvrement, par facture payée en retard",
      "valeur": 40,
      "unite": "€",
      "precision": "Due une fois par facture, non soumise à la TVA (article D441-5 du Code de commerce).",
      "source_url": "https://entreprendre.service-public.gouv.fr/vosdroits/F23211",
      "source_titre": "Entreprendre.Service-Public, Délais de paiement entre professionnels et pénalités de retard",
      "verifie_le": "2026-12-06"
    },
    "tva_seuil_ventes": {
      "libelle": "Franchise en base de TVA : seuil, ventes de marchandises, ventes à consommer sur place et hébergement",
      "valeur": 85000,
      "unite": "€",
      "precision": "Chiffre d’affaires de l’année précédente (N-1).",
      "source_url": "https://bofip.impots.gouv.fr/bofip/849-PGP.html/identifiant=BOI-TVA-DECLA-40-10-10-20260701",
      "source_titre": "BOFiP, BOI-TVA-DECLA-40-10-10 du 1er juillet 2026",
      "verifie_le": "2026-12-06"
    },
    "tva_seuil_majore_ventes": {
      "libelle": "Franchise en base de TVA : seuil majoré, ventes de marchandises et hébergement",
      "valeur": 93500,
      "unite": "€",
      "precision": "Chiffre d’affaires de l’année en cours (N) ; dépassé, la franchise cesse à la date du dépassement.",
      "source_url": "https://bofip.impots.gouv.fr/bofip/849-PGP.html/identifiant=BOI-TVA-DECLA-40-10-10-20260701",
      "source_titre": "BOFiP, BOI-TVA-DECLA-40-10-10 du 1er juillet 2026",
      "verifie_le": "2026-12-06"
    },
    "tva_seuil_services": {
      "libelle": "Franchise en base de TVA : seuil, prestations de services",
      "valeur": 37500,
      "unite": "€",
      "precision": "Chiffre d’affaires de l’année précédente (N-1).",
      "source_url": "https://bofip.impots.gouv.fr/bofip/849-PGP.html/identifiant=BOI-TVA-DECLA-40-10-10-20260701",
      "source_titre": "BOFiP, BOI-TVA-DECLA-40-10-10 du 1er juillet 2026",
      "verifie_le": "2026-12-06"
    },
    "tva_seuil_majore_services": {
      "libelle": "Franchise en base de TVA : seuil majoré, prestations de services",
      "valeur": 41250,
      "unite": "€",
      "precision": "Chiffre d’affaires de l’année en cours (N) ; dépassé, la franchise cesse à la date du dépassement.",
      "source_url": "https://bofip.impots.gouv.fr/bofip/849-PGP.html/identifiant=BOI-TVA-DECLA-40-10-10-20260701",
      "source_titre": "BOFiP, BOI-TVA-DECLA-40-10-10 du 1er juillet 2026",
      "verifie_le": "2026-12-06"
    },
    "tva_seuils_2026_inchanges": {
      "libelle": "Seuils de la franchise en base inchangés pour 2026 ; projet de seuil unique à 25 000 € abandonné",
      "valeur": true,
      "unite": "",
      "source_url": "https://entreprendre.service-public.gouv.fr/vosdroits/F21746",
      "source_titre": "Entreprendre.Service-Public, Franchise en base de TVA",
      "verifie_le": "2026-12-06"
    },
    "fe_reception_toutes": {
      "libelle": "Facture électronique : obligation de réception pour toutes les entreprises",
      "valeur": "2026-09-01",
      "unite": "date",
      "source_url": "https://entreprendre.service-public.gouv.fr/actualites/A18953",
      "source_titre": "Entreprendre.Service-Public, actualité du 2 septembre 2026 sur l’entrée en vigueur de la facturation électronique",
      "verifie_le": "2026-12-06"
    },
    "fe_emission_ge_eti": {
      "libelle": "Facture électronique : obligation d’émission, grandes entreprises et ETI",
      "valeur": "2026-09-01",
      "unite": "date",
      "source_url": "https://entreprendre.service-public.gouv.fr/actualites/A18953",
      "source_titre": "Entreprendre.Service-Public, actualité du 2 septembre 2026 sur l’entrée en vigueur de la facturation électronique",
      "verifie_le": "2026-12-06"
    },
    "fe_emission_pme_micro": {
      "libelle": "Facture électronique : obligation d’émission, PME et micro-entreprises",
      "valeur": "2027-09-01",
      "unite": "date",
      "source_url": "https://entreprendre.service-public.gouv.fr/actualites/A18953",
      "source_titre": "Entreprendre.Service-Public, actualité du 2 septembre 2026 sur l’entrée en vigueur de la facturation électronique",
      "verifie_le": "2026-12-06"
    },
    "fe_ereporting_ge_eti": {
      "libelle": "E-reporting (transmission des données) : grandes entreprises et ETI",
      "valeur": "2026-09-01",
      "unite": "date",
      "source_url": "https://www.impots.gouv.fr/sites/default/files/media/1_metier/2_professionnel/EV/2_gestion/290_facturation_electronique/guide_pratique_facturation_electronique.pdf",
      "source_titre": "DGFiP, Facturation électronique : guide pratique de démarrage au 1er septembre 2026",
      "verifie_le": "2026-12-06"
    },
    "fe_ereporting_pme_micro": {
      "libelle": "E-reporting (transmission des données) : PME et micro-entreprises",
      "valeur": "2027-09-01",
      "unite": "date",
      "precision": "La source indique que l’e-reporting suit le même calendrier que la facturation électronique.",
      "source_url": "https://entreprendre.service-public.gouv.fr/actualites/A15683",
      "source_titre": "Entreprendre.Service-Public, actualité du 19 janvier 2026 (mise à jour le 27 février 2026) sur le calendrier de la facturation électronique",
      "verifie_le": "2026-12-06"
    },
    "taux_legal_part_2024_s1": {
      "libelle": "Taux de l’intérêt légal, 1er semestre 2024, créancier particulier (personne physique n’agissant pas pour des besoins professionnels)",
      "valeur": 8.01,
      "unite": "%",
      "source_url": "https://www.service-public.gouv.fr/particuliers/vosdroits/F783",
      "source_titre": "Service-Public, Taux de l’intérêt légal",
      "verifie_le": "2026-12-08"
    },
    "taux_legal_part_2024_s2": {
      "libelle": "Taux de l’intérêt légal, 2e semestre 2024, créancier particulier (personne physique n’agissant pas pour des besoins professionnels)",
      "valeur": 8.16,
      "unite": "%",
      "source_url": "https://www.service-public.gouv.fr/particuliers/vosdroits/F783",
      "source_titre": "Service-Public, Taux de l’intérêt légal",
      "verifie_le": "2026-12-08"
    },
    "taux_legal_part_2025_s1": {
      "libelle": "Taux de l’intérêt légal, 1er semestre 2025, créancier particulier (personne physique n’agissant pas pour des besoins professionnels)",
      "valeur": 7.21,
      "unite": "%",
      "source_url": "https://www.service-public.gouv.fr/particuliers/vosdroits/F783",
      "source_titre": "Service-Public, Taux de l’intérêt légal",
      "verifie_le": "2026-12-08"
    },
    "taux_legal_part_2025_s2": {
      "libelle": "Taux de l’intérêt légal, 2e semestre 2025, créancier particulier (personne physique n’agissant pas pour des besoins professionnels)",
      "valeur": 6.65,
      "unite": "%",
      "source_url": "https://www.service-public.gouv.fr/particuliers/vosdroits/F783",
      "source_titre": "Service-Public, Taux de l’intérêt légal",
      "verifie_le": "2026-12-08"
    },
    "taux_legal_part_2026_s1": {
      "libelle": "Taux de l’intérêt légal, 1er semestre 2026, créancier particulier (personne physique n’agissant pas pour des besoins professionnels)",
      "valeur": 6.67,
      "unite": "%",
      "source_url": "https://www.service-public.gouv.fr/particuliers/vosdroits/F783",
      "source_titre": "Service-Public, Taux de l’intérêt légal",
      "verifie_le": "2026-12-08"
    },
    "taux_legal_part_2026_s2": {
      "libelle": "Taux de l’intérêt légal, 2e semestre 2026, créancier particulier (personne physique n’agissant pas pour des besoins professionnels)",
      "valeur": 6.84,
      "unite": "%",
      "source_url": "https://www.service-public.gouv.fr/particuliers/vosdroits/F783",
      "source_titre": "Service-Public, Taux de l’intérêt légal",
      "verifie_le": "2026-12-08"
    },
    "taux_legal_pro_2024_s1": {
      "libelle": "Taux de l’intérêt légal, 1er semestre 2024, créancier professionnel (« autres cas »)",
      "valeur": 5.07,
      "unite": "%",
      "source_url": "https://www.service-public.gouv.fr/particuliers/vosdroits/F783",
      "source_titre": "Service-Public, Taux de l’intérêt légal",
      "verifie_le": "2026-12-08"
    },
    "taux_legal_pro_2024_s2": {
      "libelle": "Taux de l’intérêt légal, 2e semestre 2024, créancier professionnel (« autres cas »)",
      "valeur": 4.92,
      "unite": "%",
      "source_url": "https://www.service-public.gouv.fr/particuliers/vosdroits/F783",
      "source_titre": "Service-Public, Taux de l’intérêt légal",
      "verifie_le": "2026-12-08"
    },
    "taux_legal_pro_2025_s1": {
      "libelle": "Taux de l’intérêt légal, 1er semestre 2025, créancier professionnel (« autres cas »)",
      "valeur": 3.71,
      "unite": "%",
      "source_url": "https://www.service-public.gouv.fr/particuliers/vosdroits/F783",
      "source_titre": "Service-Public, Taux de l’intérêt légal",
      "verifie_le": "2026-12-08"
    },
    "taux_legal_pro_2025_s2": {
      "libelle": "Taux de l’intérêt légal, 2e semestre 2025, créancier professionnel (« autres cas »)",
      "valeur": 2.76,
      "unite": "%",
      "source_url": "https://www.service-public.gouv.fr/particuliers/vosdroits/F783",
      "source_titre": "Service-Public, Taux de l’intérêt légal",
      "verifie_le": "2026-12-08"
    },
    "taux_legal_majoration_points": {
      "libelle": "Majoration du taux de l’intérêt légal deux mois après une décision de justice exécutoire",
      "valeur": 5,
      "unite": "points",
      "precision": "Ne s’applique qu’après une condamnation ; non calculée par l’outil.",
      "source_url": "https://www.service-public.gouv.fr/particuliers/vosdroits/F783",
      "source_titre": "Service-Public, Taux de l’intérêt légal",
      "verifie_le": "2026-12-08"
    },
    "taux_legal_base_jours": {
      "libelle": "Nombre de jours de l’année retenu pour le calcul des intérêts au taux légal, même en année bissextile",
      "valeur": 365,
      "unite": "jours",
      "texte": "365 jours",
      "source_url": "https://www.service-public.gouv.fr/particuliers/vosdroits/F783",
      "source_titre": "Service-Public, Taux de l’intérêt légal",
      "verifie_le": "2026-12-08"
    },
    "ik_bareme_voitures": {
      "libelle": "Barème kilométrique des voitures (revenus 2025, déclaration 2026)",
      "valeur": {
        "seuils": [
          5000,
          20000
        ],
        "lignes": [
          {
            "libelle": "3 CV et moins",
            "tranches": [
              [
                0.529,
                0
              ],
              [
                0.316,
                1065
              ],
              [
                0.37,
                0
              ]
            ]
          },
          {
            "libelle": "4 CV",
            "tranches": [
              [
                0.606,
                0
              ],
              [
                0.34,
                1330
              ],
              [
                0.407,
                0
              ]
            ]
          },
          {
            "libelle": "5 CV",
            "tranches": [
              [
                0.636,
                0
              ],
              [
                0.357,
                1395
              ],
              [
                0.427,
                0
              ]
            ]
          },
          {
            "libelle": "6 CV",
            "tranches": [
              [
                0.665,
                0
              ],
              [
                0.374,
                1457
              ],
              [
                0.447,
                0
              ]
            ]
          },
          {
            "libelle": "7 CV et plus",
            "tranches": [
              [
                0.697,
                0
              ],
              [
                0.394,
                1515
              ],
              [
                0.47,
                0
              ]
            ]
          }
        ]
      },
      "unite": "barème",
      "texte": "d × coefficient (+ montant fixe) selon la puissance et la distance, voir le tableau",
      "precision": "Tranches : jusqu’à 5 000 km, de 5 001 à 20 000 km, au-delà de 20 000 km. Barème inchangé par rapport à l’année précédente.",
      "source_url": "https://www.service-public.gouv.fr/particuliers/actualites/A14686",
      "source_titre": "Service-Public, actualité du 9 avril 2026 : les barèmes kilométriques 2026 sont disponibles",
      "verifie_le": "2026-12-08"
    },
    "ik_bareme_motos": {
      "libelle": "Barème kilométrique des motocyclettes, cylindrée supérieure à 50 cm³ (revenus 2025, déclaration 2026)",
      "valeur": {
        "seuils": [
          3000,
          6000
        ],
        "lignes": [
          {
            "libelle": "1 ou 2 CV",
            "tranches": [
              [
                0.395,
                0
              ],
              [
                0.099,
                891
              ],
              [
                0.248,
                0
              ]
            ]
          },
          {
            "libelle": "3, 4 ou 5 CV",
            "tranches": [
              [
                0.468,
                0
              ],
              [
                0.082,
                1158
              ],
              [
                0.275,
                0
              ]
            ]
          },
          {
            "libelle": "Plus de 5 CV",
            "tranches": [
              [
                0.606,
                0
              ],
              [
                0.079,
                1583
              ],
              [
                0.343,
                0
              ]
            ]
          }
        ]
      },
      "unite": "barème",
      "texte": "d × coefficient (+ montant fixe) selon la puissance et la distance, voir le tableau",
      "precision": "Tranches : jusqu’à 3 000 km, de 3 001 à 6 000 km, au-delà de 6 000 km.",
      "source_url": "https://www.service-public.gouv.fr/particuliers/actualites/A14686",
      "source_titre": "Service-Public, actualité du 9 avril 2026 : les barèmes kilométriques 2026 sont disponibles",
      "verifie_le": "2026-12-08"
    },
    "ik_bareme_cyclomoteurs": {
      "libelle": "Barème kilométrique des cyclomoteurs, cylindrée jusqu’à 50 cm³ (revenus 2025, déclaration 2026)",
      "valeur": {
        "seuils": [
          3000,
          6000
        ],
        "lignes": [
          {
            "libelle": "Cyclomoteur",
            "tranches": [
              [
                0.315,
                0
              ],
              [
                0.079,
                711
              ],
              [
                0.198,
                0
              ]
            ]
          }
        ]
      },
      "unite": "barème",
      "texte": "d × coefficient (+ montant fixe) selon la distance, voir le tableau",
      "precision": "Tranches : jusqu’à 3 000 km, de 3 001 à 6 000 km, au-delà de 6 000 km.",
      "source_url": "https://www.service-public.gouv.fr/particuliers/actualites/A14686",
      "source_titre": "Service-Public, actualité du 9 avril 2026 : les barèmes kilométriques 2026 sont disponibles",
      "verifie_le": "2026-12-08"
    },
    "ik_majoration_electrique": {
      "libelle": "Majoration du barème kilométrique pour les véhicules électriques",
      "valeur": 20,
      "unite": "%",
      "texte": "20 %",
      "precision": "Applicable depuis l’imposition des revenus de 2020 (CGI, annexe IV, article 6 B). Le simulateur d’impots.gouv.fr la réserve aux véhicules 100 % électriques.",
      "source_url": "https://bofip.impots.gouv.fr/bofip/2185-PGP.html/identifiant=BOI-BAREME-000001-20230720",
      "source_titre": "BOFiP, BOI-BAREME-000001 du 20 juillet 2023, barèmes d’évaluation forfaitaire du prix de revient kilométrique",
      "verifie_le": "2026-12-08"
    },
    "licenciement_anciennete_min_mois": {
      "libelle": "Indemnité légale de licenciement : ancienneté ininterrompue minimale chez le même employeur",
      "valeur": 8,
      "unite": "mois",
      "texte": "8 mois",
      "precision": "Appréciée à la date d’envoi de la lettre de licenciement ; pas d’indemnité légale en cas de faute grave ou lourde.",
      "source_url": "https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000035644154",
      "source_titre": "Légifrance, Code du travail, article L1234-9",
      "verifie_le": "2026-12-08"
    },
    "licenciement_diviseur_10_ans": {
      "libelle": "Indemnité légale de licenciement : par année d’ancienneté jusqu’à 10 ans",
      "valeur": 4,
      "unite": "fraction",
      "texte": "1/4 de mois de salaire",
      "source_url": "https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000035644692",
      "source_titre": "Légifrance, Code du travail, article R1234-2",
      "verifie_le": "2026-12-08"
    },
    "licenciement_diviseur_au_dela": {
      "libelle": "Indemnité légale de licenciement : par année d’ancienneté à partir de 10 ans",
      "valeur": 3,
      "unite": "fraction",
      "texte": "1/3 de mois de salaire",
      "source_url": "https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000035644692",
      "source_titre": "Légifrance, Code du travail, article R1234-2",
      "verifie_le": "2026-12-08"
    },
    "licenciement_seuil_annees": {
      "libelle": "Indemnité légale de licenciement : ancienneté à partir de laquelle la fraction passe de 1/4 à 1/3",
      "valeur": 10,
      "unite": "ans",
      "texte": "10 ans",
      "source_url": "https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000035644692",
      "source_titre": "Légifrance, Code du travail, article R1234-2",
      "verifie_le": "2026-12-08"
    },
    "licenciement_mois_incomplets": {
      "libelle": "Indemnité légale de licenciement : année incomplète",
      "valeur": 12,
      "unite": "mois",
      "texte": "prorata des mois complets (mois ÷ 12)",
      "precision": "L’indemnité tient compte des mois de service accomplis au-delà des années pleines, au prorata des mois complets.",
      "source_url": "https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000035644687",
      "source_titre": "Légifrance, Code du travail, article R1234-1",
      "verifie_le": "2026-12-08"
    },
    "licenciement_reference_12_mois": {
      "libelle": "Salaire de référence : moyenne mensuelle des 12 derniers mois précédant le licenciement",
      "valeur": 12,
      "unite": "mois",
      "texte": "12 derniers mois",
      "precision": "Si l’ancienneté est inférieure à 12 mois : moyenne de tous les mois précédant le licenciement. La formule la plus favorable au salarié est retenue.",
      "source_url": "https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000035644695",
      "source_titre": "Légifrance, Code du travail, article R1234-4",
      "verifie_le": "2026-12-08"
    },
    "licenciement_reference_3_mois": {
      "libelle": "Salaire de référence : tiers des 3 derniers mois, primes annuelles ou exceptionnelles au prorata",
      "valeur": 3,
      "unite": "mois",
      "texte": "3 derniers mois",
      "precision": "Une prime annuelle est comptée pour 1/12e de son montant dans chacun des 3 derniers mois. La formule la plus favorable au salarié est retenue (article R1234-4).",
      "source_url": "https://www.service-public.gouv.fr/particuliers/vosdroits/F987",
      "source_titre": "Service-Public, Indemnité de licenciement du salarié en CDI",
      "verifie_le": "2026-12-08"
    }
  }
};
