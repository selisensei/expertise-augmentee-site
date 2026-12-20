/* Chargé uniquement sur demande. Aucun accès aux autres champs du dossier. */
import Engine from "./publicodes.js";
import rules from "./modele-social.js";

const engine = new Engine(rules);
self.onmessage = ({data}) => {
  const {brut, cadre} = data;
  try {
    if (!Number.isFinite(brut) || brut <= 0 || typeof cadre !== "boolean") throw Error();
    const result = engine.setSituation({
      "date":"01/12/2026",
      "dirigeant":"non",
      "entreprise . catégorie juridique":"'SAS'",
      "entreprise . associés . unique":"non",
      "salarié . convention collective":"'droit commun'",
      "salarié . rémunération . primes":"0 €/mois",
      "salarié . rémunération . frais professionnels":"0 €/mois",
      "salarié . contrat . salaire brut":brut+" €/mois",
      "salarié . contrat . statut cadre":cadre ? "oui" : "non"
    }).evaluate("salarié . rémunération . net . à payer avant impôt");
    if (!Number.isFinite(result.nodeValue) ||
        engine.evaluate("salarié . contrat . statut cadre").nodeValue !== cadre ||
        engine.evaluate("salarié . contrat . salaire brut").nodeValue !== brut) throw Error();
    self.postMessage({net:result.nodeValue, manquants:Object.keys(result.missingVariables || {})});
  } catch (_) {
    self.postMessage({erreur:true});
  }
};
