"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Nelumbo Ramachandran Plot
 *
 * Backbone dihedrals of a protein, φ across and ψ up, in the chart family's
 * language:
 *
 * - Favoured and allowed regions as two tonal shapes on a rounded square,
 *   from a reference built for this component: 70,000 residues of 260
 *   protein structures at 1.1 Å or better (PDB, B-factors under 30), each
 *   kind of residue on its own (general, glycine, proline, before proline),
 *   favoured holding 98% of them and allowed 99.95%, as MolProbity counts.
 * - A point per residue in the plot's color, outliers in red and named in
 *   pills; glycines as triangles and prolines as squares, each judged
 *   against its own regions. `kind` draws the regions of one kind.
 * - Chips counting favoured, allowed and outliers. Pointing at a residue
 *   names it with its angles; `selectable` walks them with the arrows and
 *   `onActiveChange` gets them.
 *
 *   <RamachandranPlot residues={residues} />
 *
 * Helpers: `dihedral`, `phiPsi` (angles from a backbone of N, CA, C
 * positions), `ramaKind` and `ramaClass` (where a residue's angles fall).
 */

type Color = "blue" | "cyan" | "green" | "amber" | "orange" | "red" | "pink" | "purple" | "brand"
type Vec = [number, number, number]

export type RamaKind = "general" | "gly" | "pro" | "prepro"
export type RamaClass = "favoured" | "allowed" | "outlier"
export type RamaResidue = {
  phi: number
  psi: number
  /** One or three letters. G and P choose their own regions. */
  residue?: string
  /** The residue after it, for pre-proline. */
  next?: string
  number?: number
  chain?: string
  /** Overrides the kind read from the residue's name. */
  kind?: RamaKind
}
export type RamaFocus = (RamaResidue & { index: number; kind: RamaKind; class: RamaClass }) | null

const REGIONS: Record<RamaKind, string> = {
  general:
    "gijklllmmnmmlkjjklmnnljheb85311010101000000123467898642100000000001246addfhijkllmmmlkihhijlllkheb8532110000000000001245789876421000000000011358b" +
    "cefghijkkkkjigffghjjjifc853210000000000000113579a98643210000000000012469acdeghiiiihhgfedefghgfd953210000000000000112468aa98532110000000000012468" +
    "8abddeffffeedddccddedca642100000000000001134679aa9753110000000000001234679abbccccbbbbccbbbbba864210000000000000012469bccb96421000000000000011235" +
    "79aa98888899abbaaaa8754211100000000000011369ceffeb8421000000000000001135689876556799aaaa998753210000000000000001247bfhiiheb631100000000000000124" +
    "56765445689aaaaa987532111110000000000011259dgjkkjgd84210000000000000012334443346789aaaaa98643100000000000000001135aehjllkiea52101010000000000112" +
    "22323467889aaabaa8753211111000000010101136aehjllkiea5210101010000000001111113478999aabbba97532000000000000001011359dgikkjhd942101010000000000001" +
    "11113579a999aaaa997542111110000000000011257beghihfc74210000000000000000000013478998999988765320000000000000000012368bdefec8531100000000000000000" +
    "011124678899aa87765432111110000000000001124579bba863210000000000000000000011235678abba9876532100000000000000000011235677653211000000000000000000" +
    "1122346789bbbba987542211111111110000000001123444332110000000000000000000123456789acccbaa97643320012232211000000000112222211110000000000000000000" +
    "23456789abcdcba9876654323334443211000000000011111100000000000000000000012467899abccddcba98877655556676532100000000000111000110000000000000000001" +
    "3478aaaabcddddcbbbaa999aa999986421000000000000000000000000000000000000113579aaaabcddeedddddcdefgffdca9753110000000000011111111100000000000000012" +
    "4679aaabcdeeeefffgfghikkkjhfca75310000000000000112232211000000000000011356789aabcefgggghhiijkmooonlifc853100000000000112344543211000000000000123" +
    "578889abdfhiihiijkkmnprrrqolhd953100000000000113467765321000000000000124567779abehjkkjjkllmoqstutsqnjfa63110101010101124689a97431010101010101123" +
    "4555679cfikllkklmnoprtuvvtrokgb6311010101010123579bba85310101010101010233344579cgjlllllmmnoqsuvwvurokgb530101010101023468abba7531010101010101012" +
    "222357adgiklllmmmnoqsuvvvtrokfa520101010101124578aaa97421010101010101011112469cefhjklmmmmnoqrtuvutqnje942010101010123568999875421010101010101010" +
    "12358bdeghjklmnnmnoprstutspmid73110101010112357899987643210000000000010112468bdfgijlmnnnnnopqssssqokgb52110101010112457899aa98653211010101010101" +
    "12468bdfhjkmnoonnoppqrrrqpmie8420101010101123579acddcb97532101010101010112358adgiklmnooooppqqrrqpnkgb631010101010112358befgggec96421000001010101" +
    "12357adgjlmmnnooppqqqqqpnlhd842101010100001247bfhijjjheb742110000000000113468behjlmmnnoppqqqqppnlifa52100000101010135aehjkllkjgc8521101010100001" +
    "23579cfhjlmmmnoppqqqponljgb631101010101010237cgjlmmmljgc84201010101010112468adfijklmmnoppqqponljgc8421101010101010248dhjlmmmkifb7320101010101011" +
    "2358bdgijkllmnnoopoomkigd85210000000101011359ehjlmlljhe953101010100000012357adgijjkllmnnnnnmkifc85310000000000001248cfikllljhfb74210000000000001" +
    "1246adghijjkllmmmlkjheb85321000000000001247behjlllkigd9531000000000000011247adfhiijjkkkkkjhgdb74311000000000010135aehklmmmkifc742101000000000001" +
    "2358bdfghiijjjjiigfda743211100000001010248dhjmnnnmkheb6321010100000000012469bdfghiiiiihhgfeca742000000000001011259eilnoonmkhd9531101010000000001" +
    "357acefghhhhhhggfffdb85321100000000101125afjlnoonljfc7421101010000000001357adefgghhggfffgggfda7421000000000001135afilnnnmkhea5310100000000000001" +
    "247bdffggggffeefhhhgec9532100000000001135aehklmlkigc84210000000000000001247bdfgggffeeefhijjigeb7421000000000001258dgijkjigeb74210000000000000001" +
    "358befgggffeeegjklkjhfc8521000000000001247beghhhgfca74210000000000000011359cefgggffeefiklmmljhea6310100000000012369cefffedb964210000000000000011" +
    "46acefggggfffgilmnmmkifc73201010101010112479bcdddca86321100000000000001247bdefggggggghikmmnmljgd842010101010101123568abcbb9754211000000000001012" +
    "58bdefgggghhhhiklmmmlkhd84211010101010101234689aa9876432100000000000112369bdefgghhiiijjkllmmljhd842110101000000011234678887765431100000000001124" +
    "7acdefghijjjkklmmmmmljhd9532211110000000001224555667765321000000000011247acefghijkkllmnooonnmkifc85433221010100000111233346777542110000000001135" +
    "8acefhijklmmnoopppponmkheb97654321101010101011122356765321100000000011358bdfgijklmnnoppqqqqponljhfcb98643210101010101111234566543210100000001135" +
    "8ceghjklmnoopqqqqqqqponlkigecb8642101010101000012345666543111000000011359dfhiklmnoppqqrqqqqqqponmkigfda74210101010101011245788765321100000001136" +
    "begiklmoopqqrrrrrrqqqqponmkigeb84210101010100012357899875421000000010236cfhjlmnopqqrrrrrrrrqqqqponmjheb74210000000000113468998865321010101010247" +
    "dgikmnopqqqrrrrrrrqqqqqqpomkhea63210000000000124689a98654311010101011248ehjlnopqqqqqqqqqqqqqqqqqpomkhd95310101010101112479aa9754321101010101235a" +
    "fikmnpqqqqqqqqpppqqqqqqqpnmjgc74210101010101123579aa8643210101010112347bgjlnopqqqqqqppoopppppqqponliea53110101010101234679997532110101010113469d" +
    "ikmoopqqqqqqpoooooppppppnmjgc84211010101011234578997642101010101012358bejlnopppqqqppoonnnooppponmkiea63101010101011235789987532101010101012469dg" +
    "kmnopppppppoonnmnoooooomljgc85210101000001124578998753110101010101246aehkmnooooooonnnnmmmnoooonmkhea64211000000000123578898753210000010101236aei" +
    "klnnnnnnnnnnmmmmmnooonmligc853101010101000113456788764210000000001135aehiklmmmmmmnnmmllllmnonmljheb7421010101010101123457898642100000000011258cg",
  gly:
    "rsttttssssssstuvwvvutrqnlhd95210000000001247chloruvvvutrponmllmnopqqqqqrrstttssrrrrrrtuvvvutsqpmjfb6321000000001237bfjmprtuvuusrpomlllmnpqqrrrrr" +
    "qrssssrqppppqstuvutsrpnlhd8421000000000136bfjmoqsttttsrqonmlllmnpqqrqqqqqqqrrqqponnnoqstttsrqomjfb6311000000001249ejmprstttssrqpomllllmnopqqqqqp" +
    "ppppppoonmllmoqrrrrqonkhd8421000000000137chlprtuuutsrqponmlkkllmnoppppppoooooonnmkjjkmnpppponlifb6311000000001249fjnrtuvvutsqponmlkjjkklmmnnoooo" +
    "nnnnnnnmkjihikmnoonmljgc8421000000000125bglpsuvwwvtrpommlkjijjjjkllmnnnnmmmnnmlkjhgghjklmmmkjgd95311000000000125bhmqtvwxwvurpmlkjihhhiiiijkklmmm" +
    "lllmllkjhfefghjkkkkjheb74210000000000125bhmqtvwxxwuromkihgggghhhhhijklllkkkkkjihfdddfghijjihfc853110000000000125bglpsvwxxwuroljhfedeeffggghijjkk" +
    "jkkjjihfecbcdfghhhgfda7421000000000001249fkoruvwwvtrolifdcbbcdeeffghiiijjjjjihgedcbbdefggggec96321000000000000137dinqsuvvusqnkheca99abcdeefgghhi" +
    "ijjjihfedcbbcdfgggfeb85321000000000000125bgkoqsttsroligdba9878abcddeefghhiiihgfedcbbbdefffeda753110000000000001248dhknpqqqomjhecba986679abbccdfg" +
    "ghhhggfedcbaabdeeedb96421100000000000001259dhjlmnmljgecbba98655678999bdeefffffedcb988abcdcb9753210000000000000011358cfhiiihfdbaaaa976444556668ac" +
    "bcdeeedca87679abbb9753211111000000000000113479cdddcb988888876543333345798abcccb9865568aba9864322222111000000000001123467777665566777665332222346" +
    "79abba97544468aaa986544444322110000000000011123334444555567887643221224589aaa8754334579abbba9888876432110000000000001111223456666689997543222246" +
    "89aa9753222357acefffeedddca853210000000000000001123568887789a9865444334679997643212358cfhjjjjiiihgec9532100000000000001123579aaa9889997666655445" +
    "6787653211236bfilmnnmmmmlkigd9531100000000000012357abccba8788877788765455565432212348dilnpqqpppppomjgc74210000000000011358aceeedb97777789aa98644" +
    "344332222346bfknprssssstsrpmjfa521000000000001247bdfgggfdb9888abcccb9643222222234569chloqstttuvvvtsplhc631000000000011359dfhiihgfdcbbcdefeeca753" +
    "21111124579beimprttuvvwxwvtqnid73100000000001236behijkjihgfeefghhhgec8532111123579bcfjmprtuuvwxyxwurnje83100000000001247cfijlllkkjihhhijjjhgda64" +
    "211112468acdgjnpstuuvwxyxwurnje73100000000001248cgilmnnnmlkjjjjkkkiheb74211123469bcdgjmprttuvwxxxvtqnid73100000000001259dhkmopqqponlkkkllkjheb74" +
    "211124579bbdfjmprstuuvwwvusplgb5210000000001237cgknprsttsqpnlkkkkkigeb7421123579abbcfjmprsttuuvvusqnje9421000000000125afjnqsuvvvutromlkkjjhfd963" +
    "1123579bbcbdgknqstttttttsqolhc6310000000001248dimpsvwxxxwuspnlkjihgeb853112469bcdddeilprtuuuuttsqomie9421000000000125bgkosuxyzzyxvtqnlkihgec9642" +
    "12357aceeeegjnqtuvvvutsrpmjgb6310000000001237dimqtwyzzzzywtqnljigfda743123479cdefffhkortvwwvutrpnkhd8421000000000125afkosvxzzzzzxvtqnljhfdb86321" +
    "2368bdefffgilortvwwvusqoliea5310000000001136chmptvyzzzzyxvspmkhfec964211247aceffffgiloqsuvvusromjfb74210000000001248ejnquwyzzzzxwtroligdb9753211" +
    "247aceffffgiknprsttsqomjgc84210000000001136bgkoruwyzzzywusqnkheb864321112479cdeeffgikmopqqqpomjgd953110000000001248dhlpsuwyzzyxvtromjgc854321111" +
    "2368acdeeefhjlmnooomligc953210000000001136bfjmpsuwxyyxwusqnlifb64211100113468acddefgiklmnmlkifc8532100000000001247cgknpsuvwxxwutqomkhea531100001" +
    "123469bcdeefhiklllkifc85321000000000001248dhknprtuvvvusrpnljgd9521000000112357abcddefhjkkkjheb74211000000000001249dhknpqrsttsrqomljhfc7421000000" +
    "0112468abcccdfhijihgda74311000000000001248dhkmopqqqqponlkjhfda6321000000001234689aaabceggggfdb85321000000000001247cfikmnnonnmljihgfdb75311000000" +
    "00112346677779bdeffedc96421100000000001236aegikkllkkjhgfeddb864210000000000112344444468acdeedca74211000000000011247bdfhhhhhgfedccbb9753110000000" +
    "0000112222223468bdeedca742110000000000012357acddeeddcbaaaa986421100000000000011111112357acdddb96421000000000000112356789aabbb9888876532100000000" +
    "00000000111123579bccb975321000000000000011223455789a9866665432110000000000000000011235689bba9864321100000000000001112233567876544443221110001000" +
    "000000000123578abba9865432110000000000000001112234565443333332211111111110000000113479bcccba8766532110000000000000000111233433222344443322222221" +
    "1100011112469bdeedcb9987643210000000000000000001122222223467765433334332211111122357bdeffedcbaa9754211000000000000000000111112235789a97644556543" +
    "32112233467acegggfedcbba8643110000000000000000000011123579bccb97556787654323345679bdeghhhgfeddcba8642110000000000000000000112357abdddcb866799976" +
    "5434578abdeghiijiihgffeedb863210000000000000000000123479cdeeedb97689a98765568acdeghijkkkkjjiihhhgec9532100000000000000000112469cdeffedb97679a998" +
    "8778bdeghijklmmmmllkkkkkjhfc84210000000000000000112469befgggfeca76789999a9abdfgijklmnnnnnnnnnnnmlkhea631100000000000000112469ceghhhhgfdb977789aa" +
    "ccdeghiklmnnooooopppppponljgc74210000000000000112358cegiijjihgedba99abbceefgijklmnooooppqqrrrrqpomkhd8421000000000000112358begijkkkjihfedccccdde" +
    "ghijklmnnooppppqrstttsrqpnlhe952100000000000112469cegikllllkjhggfffffffgjjkllmnoopppoopqstuuuusrpnlhe9521000000000001247beghjklmmmlkjihhhhhhhhii" +
    "lllmnoopppppoopqsuvwvvtsqnkhd842100000000001248cfikllmmmmmmlkjiiiijjjjkkmnnnoopqqqqppoprtuwwwvusqnkhd84210000000001137cgjmnooonnnmmlkjjjjkkklllm" +
    "ooppppqqrrrqqpqstvwwwvuspnkgc7321000000000125afjnprrrqponnmmlkjkkllmmmnnpqqqrrrrsssrrrrtuvvwvutrpmjfa6311000000000136chmprtutsrponmmlkkklmmnnooo" +
    "qrssssrssttssstuuvvvutsqolhd95210000000001248ejnrtuvvusqonnmllllmnoooppqrsstttsssttsstuvvvvuusrpmjfb7321000000000125afkoruvwvutrponmlllmnoppqqqq",
  pro:
    "0000000000125bhloqrrqpomkgc63100000000000000000000000000000000000000000000000000000137dhkmnnnmkifb6311000000000000000000000000000000000000000000" +
    "000000000001247cfhijihfd96311000000000000000000000000000000000000000000000000000000012369cdeeca8531100000000000000000000000000000000000000000000" +
    "000000000000011346788754211000000000000000000000000000000000000000000000000000000000001122333322110000000000000000000000000000000000000000000000" +
    "000000000000000011111111000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000" +
    "000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000" +
    "000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000" +
    "000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000" +
    "000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000" +
    "000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000" +
    "000000000000000000000000000000001000000000000000000000000000000000000000000000000000000000000000110001111111000000000000000000000000000000000000" +
    "000000000000000000000111221111222221100000000000000000000000000000000000000000000000000000011234444322334322100000000000000000000000000000000000" +
    "000000000000000000113579aa9643345432100000000000000000000000000000000000000000000000000001136adfggfc85455542110000000000000000000000000000000000" +
    "00000000000000000136bfjlmlkhd85554321000000000000000000000000000000000000000000000000000125bgknpqpolhc744322100000000000000000000000000000000000" +
    "000000000000000125aglortttrokf843221100000000000000000000000000000000000000000000000001248ekosuwwvtqmha42111000000000000000000000000000000000000" +
    "00000000000001136chnruxyyxvrnhb421000000000000000000000000000000000000000000000000000125afkptwyzzyvsnha41000000000000000000000000000000000000000" +
    "0000000000001248dimquxzzzyvrmg931000000000000000000000000000000000000000000000000000137cgkoruxyzyxupke731000000000000000000000000000000000000000" +
    "000000000001249fjmpsuwxyxvrnib52100000000000000000000000000000000000000000000000000136chloqsuvwvusoke7310000000000000000000000000000000000000000" +
    "00000000000138eimoqsttttrolga421000000000000000000000000000000000000000000000000001249ejmpqrrrrpnkgb52100000000000000000000000000000000000000000" +
    "0000000000125afjmopqppnmjfb6310000000000000000000000000000000000000000000000000000125afilnoonmkhea5310000000000000000000000000000000000000000000" +
    "0000000000125aehklmmljgc85210000000000000000000000000000000000000000000000000000001259dgijkjifc7421000000000000000000000000000000000000000000000" +
    "00000000001258ceghhgec7421000000000000000000000000000000000000000000000000000000001257bdeffdb852100000000000000000000000000000000000000000000000" +
    "00000000011358acdedc963210000000000000000000000000000000000000000000000000000000012368acdddca742100000000000000000000000000000000000000000000000" +
    "00000000012468abdeeeca63110000000000000000000000000000000000000000000000000000000123579bdeggec84210000000000000000000000000000000000000000000000" +
    "000000000112457adghhgea6310000000000000000000000000000000000000000000000000000000012346aehjjigc7310000000000000000000000000000000000000000000000" +
    "000000000001135aeijkjhd84100000000000000000000000000000000000000000000000000000000001249ehjkjhd8410000000000000000000000000000000000000000000000" +
    "0000000000001148dgijigd84100000000000000000000000000000000000000000000000000000000000136aeghhfc7310000000000000000000000000000000000000000000000" +
    "00000000000001247befeda6310000000000000000000000000000000000000000000000000000000000011369cdcb74211000000000000000000000000000000000000000000000" +
    "000000000000011369bcb97422110000000000000000000000000000000000000000000000000000000001247acdcb86432110000000000000000000000000000000000000000000" +
    "00000000000001258cefedca8753210000000000000000000000000000000000000000000000000000000135adghhggfeda742100000000000000000000000000000000000000000" +
    "0000000000000136bfhjkkllkigc842100000000000000000000000000000000000000000000000000000148dgjlnopppnlhd7310000000000000000000000000000000000000000" +
    "0000000000001249eilnqrtttrplhb521000000000000000000000000000000000000000000000000000125afjnqsuwxwvspke731000000000000000000000000000000000000000" +
    "000000000000126bhlosvxyzyxurmg941000000000000000000000000000000000000000000000000000136dimqtwzzzzyvsnha41000000000000000000000000000000000000000" +
    "000000000000148ejosvyzzzzzwsnha4100000000000000000000000000000000000000000000000000125chmqtxzzzzzzwrmg931000000000000000000000000000000000000000" +
    "00000000000149fkosvxzzzzzyvqlf7310000000000000000000000000000000000000000000000000125cinruwyzzzzzxtpjd621000000000000000000000000000000000000000" +
    "0000000000137flptvwyzzzzyvrmha4100000000000000000000000000000000000000000000000000138gmqtvxxyyyxvspke7310000000000000000000000000000000000000000" +
    "0000000000138flqtvwwwwwusplga42100000000000000000000000000000000000000000000000000137ekortuuttsrolhc62100000000000000000000000000000000000000000",
  prepro:
    "fghhiiiiiiihhhhhhhhhhhgfdb96421100000000000000000000000000000000011357addeffffffffffeeeeeeeeeedca8642110000000000000000000000000000000000112469b" +
    "bccccbbbccccbbbbbbbbbba8754221000000000000000000000000000000000000123579899987778998877777777765432110000000000000000000000000000000000000112356" +
    "566655455666544444444443221100000000000000000000000000000000000000011234334333233343332222222222111000000000000000000000000000000000000000011123" +
    "222221122222221111111111100000000000000000000000000000000000000000000111111111111111111111111100000000000000000000000000000000000000000000000011" +
    "000000000111000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000" +
    "000000000000001111100000000000000000000000000000000000000000000000000000000000000000111111111000000000000000000000000000000000000000000000000000" +
    "000000000001112222211100000000000000000000000000000000000000000000000000000111000011223343322110000000000000000000000000000000000000000000000000" +
    "111111111112345555543211000000000000000000000000000000000000000000000000112222211122456787654221111000000000000000000000000000000000000000000001" +
    "2233333221235789a987532111111100000000000000000000000000000000000000001123455543222468abbba86432222221100000000000000000000000000000000000000112" +
    "34667664323468abcba8654444443211000000000000000000000000000000000000011246788876433468abcba97667887654221000000000000000000000000000000000000123" +
    "5689a986533468abbba989abccba86421100000000000000000000000000000000001123578aaa8753335789aaaabcdeffedb8642110000000000000000000000000000000001123" +
    "5689a9865323456889acdfghihhgeb85321000000000000000000000000000000000112346788876432234568acefhijkkjigda64210000000000000000000000000000000000123" +
    "34667664321123468bdfhjklllkjhfc8531100000000000000000000000000000000011223455543221123469cegiklmmmlkigd95311000000000000000000000000000000000112" +
    "22333332211112469cehjkmmnnmljgd9632100000000000000000000000000000000001111222221110112469cehjkmmnnmkjgd95321000000000000000000000000000000000001" +
    "11111111100112468begiklmmmlkifc8531100000000000000000000000000000000000000011100000112358adfhjklllkigeb74211000000000000000000000000000000000000" +
    "000000000000123469bdfhijjjihfc9632100000000000000000000000000000000000000000000000001123579bdfghhhgec9642110000000000000000000000000000000000000" +
    "00000000000011224568acdeeedb964321000000000000000000000000000000000000000000000000000112234579abbb9864321100000000000000000000000000000000000000" +
    "000000000000001112334567776543211000000000000000000000000000000000000000000000000000000111122344443321110000000000000000000000000000000000000000" +
    "000000111000000001111222222111100000000000001111000000000000000000000000000111111111000000001111111110000000000001111111111000000000000000000000" +
    "001112222211110000000000100000000000000011222332221110000000000000000000011223333322211100000000000000000000000112345555432211000000000000000000" +
    "1123345555433221100000000000000000000011245789987653211000000000000000011234567887665432110000000000000000000112468bcdddca8642110000000000000011" +
    "234579abbaa9865321100000000000000000112469ceghhhgec96421100000000000011235679bcddddcb9753211000000000000000112358cfhjkkkjhfc95321000000000001122" +
    "568acdffgggfeca7532100000000000000011347behjlmmmlkifb742110000000000112368acefhiiiiigfc9642110000000000000112359cgjlnooonmjhd9532100000000011234" +
    "7aceghijkkkjiheb85311000000000000011247aehkmoppponlifb7421100000000112358bdfhikllmllkigd96321000000000000011357behkmopqqpnljfb742110000000011246" +
    "9cegijlmmnmmljheb7421100000000000012358behkmopqppnlifc853110000000012346acegiklmnnnmlkifc8532111110000000011347behjlnoppomkifb753110000000112357" +
    "adfhiklnnonnmkigda7533221111111000112469cfikmnnnmljgea743110000000112358bdfhjklnnoonmljhfda865443222111110112357adgijlllkjhfc9643110000000112458" +
    "adfhiklmnnnnmlkjhfdba98765433222111112458bdfhiiihgeca8643211000000112358acegijlmnnnnnmlkjigfeddcb97544332111122457acefffedca98653211000000112357" +
    "9ceghjklmnnnnnmmlkjihhhgfdb87654321111223568abbbba9998764321000000112357acefhikllmnnnnnnmllkkkkjigeca97643211111234567777899a9865321100000112357" +
    "aceghijklmmnnooonnmmnnnmljhedb975421100112234455678aaa875321100000112358bdeghijklmmnnoooooooopponljhfdb964311000111222345689a9865321100000112468" +
    "bdfghijklmmnnoooooppqqqpomligeca7532100000111123467888764321000000112468bdfghjklmmmnnooooppqqrrqpnmkifdb8532100000001112346676643211000000112468" +
    "bdfgijklmnnnnnoooppqqrrqpomkigdb7532100000000112234555432211000000112469ceghjklmnnnnnnnnooppqqqqponljgda742110000000001122333332211000000011347a" +
    "egijklmnnooonnnnnooppqqqponljgda642110000000000111222221110000000012358bgiklmnoooooonnnnnoopppppponligc953210000000000001111111110000000011246ad" +
    "hjlnoppppppoonnnnnoopppponmkifc842110000000000000001110000000000011358beikmopqqqqppoonnnnnoopppponmkhea642100000000000000000000000000000012359dg" +
    "jlnpqqrrqppooonnnnoooppoomljgd953210000000000000000000000000000001236aehjlnpqqrrqppoonnnnnnooooonlkhfb742110000000000000000000000000000001247beh" +
    "jlnopqqqppoonnnnmnnnnonnmkigd9632100000000000000000000000000000001247behjkmnopppoonnmmmmmmmmmmmlkjheb7431100000000000000000000000000000001246aeg" +
    "ijlmmnnnnmmlllllllllllkkihec853210000000000000000000000000000000012369dfgijkklllkkkkjjjjjjjjjjiigec9642110000000000000000000000000000000012358ce",
}
const G = 72
// the reference's grid: 5° cells, rows along ψ from −180, columns along φ; 10 is allowed's edge, 20 favoured's
const level = (kind: RamaKind, phi: number, psi: number) => {
  const s = REGIONS[kind]
  const at = (r: number, c: number) => {
    const ch = s.charCodeAt((((r % G) + G) % G) * G + (((c % G) + G) % G))
    return ch <= 57 ? ch - 48 : ch - 87
  }
  // Catmull-Rom across 4×4 cells, so region edges run smooth rather than faceted
  const u = (phi + 180) / 5 - 0.5
  const v = (psi + 180) / 5 - 0.5
  const c0 = Math.floor(u)
  const r0 = Math.floor(v)
  const cr = (p0: number, p1: number, p2: number, p3: number, t: number) => p1 + 0.5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0)))
  const row = (r: number) => cr(at(r, c0 - 1), at(r, c0), at(r, c0 + 1), at(r, c0 + 2), u - c0)
  return cr(row(r0 - 1), row(r0), row(r0 + 1), row(r0 + 2), v - r0)
}

const THREE: Record<string, string> = { GLY: "G", PRO: "P" }
const one = (r?: string) => (!r ? "" : r.length === 3 ? (THREE[r.toUpperCase()] ?? r.toUpperCase()) : r.toUpperCase())

/** Which regions a residue is judged against. */
export function ramaKind(residue?: string, next?: string): RamaKind {
  const a = one(residue)
  if (a === "G") return "gly"
  if (a === "P") return "pro"
  return one(next) === "P" ? "prepro" : "general"
}

/** Where φ and ψ (degrees) fall for a kind of residue. */
export function ramaClass(phi: number, psi: number, kind: RamaKind = "general"): RamaClass {
  const q = level(kind, wrap(phi), wrap(psi))
  return q >= 20 ? "favoured" : q >= 10 ? "allowed" : "outlier"
}

const wrap = (a: number) => ((((a + 180) % 360) + 360) % 360) - 180

/** The dihedral angle of four points, in degrees. */
export function dihedral(a: Vec, b: Vec, c: Vec, d: Vec) {
  const sub = (p: Vec, q: Vec): Vec => [p[0] - q[0], p[1] - q[1], p[2] - q[2]]
  const cross = (p: Vec, q: Vec): Vec => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]]
  const dot = (p: Vec, q: Vec) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2]
  const b0 = sub(a, b)
  const b1 = sub(c, b)
  const b2 = sub(d, c)
  const l = Math.hypot(...b1) || 1
  const n1: Vec = [b1[0] / l, b1[1] / l, b1[2] / l]
  const v = sub(b0, n1.map((x) => x * dot(b0, n1)) as Vec)
  const w = sub(b2, n1.map((x) => x * dot(b2, n1)) as Vec)
  return (Math.atan2(dot(cross(n1, v), w), dot(v, w)) * 180) / Math.PI
}

/**
 * φ and ψ along a chain from its backbone. A residue without a neighbour
 * joined by a peptide bond (C to N within 2 Å) on both sides is left out.
 */
export function phiPsi(backbone: { n: Vec; ca: Vec; c: Vec; residue?: string; number?: number; chain?: string }[]): RamaResidue[] {
  const out: RamaResidue[] = []
  const joined = (p: Vec, q: Vec) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < 2
  for (let i = 1; i < backbone.length - 1; i++) {
    const [p, r, nx] = [backbone[i - 1], backbone[i], backbone[i + 1]]
    if (!joined(p.c, r.n) || !joined(r.c, nx.n) || (p.chain ?? "") !== (r.chain ?? "") || (nx.chain ?? "") !== (r.chain ?? "")) continue
    out.push({ phi: dihedral(p.c, r.n, r.ca, r.c), psi: dihedral(r.n, r.ca, r.c, nx.n), residue: r.residue, next: nx.residue, number: r.number, chain: r.chain })
  }
  return out
}

function useResolved(ref: React.RefObject<HTMLElement | null>, specs: string[]) {
  // canvas does not read CSS variables: paint each color through a probe and read the pixel back, again when the theme changes
  const [colors, setColors] = React.useState<number[][]>([])
  const key = specs.join("|")
  React.useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const probe = document.createElement("span")
    probe.style.display = "none"
    el.appendChild(probe)
    const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!
    const run = () =>
      setColors(
        specs.map((s) => {
          probe.style.color = s
          ctx.clearRect(0, 0, 1, 1)
          ctx.fillStyle = getComputedStyle(probe).color
          ctx.fillRect(0, 0, 1, 1)
          return Array.from(ctx.getImageData(0, 0, 1, 1).data.slice(0, 3))
        }),
      )
    run()
    const mo = new MutationObserver(run)
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "style", "data-theme"] })
    return () => {
      mo.disconnect()
      probe.remove()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return colors
}

type RamachandranPlotProps = Omit<React.ComponentProps<"div">, "children"> & {
  residues: RamaResidue[]
  /** Whose regions are drawn behind the points. Default "general"; each point is still judged against its own. */
  kind?: RamaKind
  color?: Color
  /** Name outliers in pills. Default true. */
  labels?: boolean
  /** Chips counting favoured, allowed and outliers. Default true. */
  legend?: boolean
  /** The plot's side at most, in px. Default 440. */
  size?: number
  selectable?: boolean
  onActiveChange?: (focus: RamaFocus) => void
}

const PAD = { l: 8, r: 44, t: 28, b: 36 }
const TICKS = [-180, -90, 0, 90, 180]

function RamachandranPlot({
  residues,
  kind = "general",
  color = "blue",
  labels = true,
  legend = true,
  size = 440,
  selectable = false,
  onActiveChange,
  className,
  "aria-label": ariaLabel,
  ...props
}: RamachandranPlotProps) {
  const wrapRef = React.useRef<HTMLDivElement>(null)
  const canvas = React.useRef<HTMLCanvasElement>(null)
  const [width, setWidth] = React.useState(0)
  React.useLayoutEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setWidth(Math.round(e.contentRect.width)))
    ro.observe(el)
    setWidth(Math.round(el.getBoundingClientRect().width))
    return () => ro.disconnect()
  }, [])

  const S = Math.max(160, Math.min(size, width) - PAD.l - PAD.r)
  const ox = PAD.l + Math.max(0, (width - S - PAD.l - PAD.r) / 2)
  const oy = PAD.t
  const height = PAD.t + S + PAD.b
  const sx = (phi: number) => ox + ((wrap(phi) + 180) / 360) * S
  const sy = (psi: number) => oy + S - ((wrap(psi) + 180) / 360) * S

  const hue = `var(--${color})`
  const specs = React.useMemo(
    () => ["var(--surface-container)", `color-mix(in oklab, ${hue} 16%, var(--surface-container))`, `color-mix(in oklab, ${hue} 40%, var(--surface-container))`],
    [hue],
  )
  const rgb = useResolved(wrapRef, specs)

  const judged = React.useMemo(
    () =>
      residues.map((r) => {
        const k = r.kind ?? ramaKind(r.residue, r.next)
        return { k, c: ramaClass(r.phi, r.psi, k) }
      }),
    [residues],
  )
  const counts = { favoured: 0, allowed: 0, outlier: 0 }
  for (const j of judged) counts[j.c]++

  // ---- regions, painted per pixel from the grid, edges eased over a fraction of a level
  React.useLayoutEffect(() => {
    const cv = canvas.current
    if (!cv || !width || rgb.length !== 3) return
    const dpr = window.devicePixelRatio || 1
    const n = Math.round(S * dpr)
    cv.width = n
    cv.height = n
    const ctx = cv.getContext("2d")!
    const img = ctx.createImageData(n, n)
    const ease = (q: number, t: number) => Math.max(0, Math.min(1, (q - t) / 0.7 + 0.5))
    for (let y = 0; y < n; y++) {
      const psi = 180 - ((y + 0.5) / n) * 360
      for (let x = 0; x < n; x++) {
        const phi = ((x + 0.5) / n) * 360 - 180
        const q = level(kind, phi, psi)
        const a = ease(q, 10)
        const b = ease(q, 20)
        const o = (y * n + x) * 4
        for (let ch = 0; ch < 3; ch++) {
          const base = rgb[0][ch] + (rgb[1][ch] - rgb[0][ch]) * a
          img.data[o + ch] = base + (rgb[2][ch] - base) * b
        }
        img.data[o + 3] = 255
      }
    }
    ctx.putImageData(img, 0, 0)
  }, [width, S, rgb, kind])

  // ---- focus
  const order = React.useMemo(() => residues.map((_, i) => i).sort((a, b) => residues[a].phi - residues[b].phi), [residues])
  const [hover, setHover] = React.useState<number | null>(null)
  const [selected, setSelected] = React.useState<number | null>(null)
  const [cursor, setCursor] = React.useState<number>(order[0] ?? 0)
  const [focused, setFocused] = React.useState(false)
  const active = hover ?? (focused && selectable ? cursor : selected)
  const focusOf = (i: number | null): RamaFocus => (i == null || !residues[i] ? null : { ...residues[i], index: i, kind: judged[i].k, class: judged[i].c })
  const cb = React.useRef(onActiveChange)
  cb.current = onActiveChange
  React.useEffect(() => {
    cb.current?.(focusOf(active))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, residues])

  const at = (ev: React.PointerEvent) => {
    const b = wrapRef.current!.getBoundingClientRect()
    const mx = ev.clientX - b.left
    const my = ev.clientY - b.top
    let best: number | null = null
    let bd = 12 * 12
    residues.forEach((r, i) => {
      const d = (sx(r.phi) - mx) ** 2 + (sy(r.psi) - my) ** 2 - (judged[i].c === "outlier" ? 20 : 0)
      if (d < bd) {
        bd = d
        best = i
      }
    })
    return best
  }
  const onKeyDown = (ev: React.KeyboardEvent) => {
    if (!order.length) return
    const i = Math.max(0, order.indexOf(cursor))
    let next = cursor
    if (ev.key === "ArrowRight" || ev.key === "ArrowDown") next = order[(i + 1) % order.length]
    else if (ev.key === "ArrowLeft" || ev.key === "ArrowUp") next = order[(i - 1 + order.length) % order.length]
    else if (ev.key === "Home") next = order[0]
    else if (ev.key === "End") next = order[order.length - 1]
    else if (ev.key === "Escape") {
      setSelected(null)
      ev.preventDefault()
      return
    } else return
    ev.preventDefault()
    setCursor(next)
    setSelected(next)
  }

  const nameOf = (r: RamaResidue) => `${one(r.residue)}${r.number ?? ""}${r.chain ? ` ${r.chain}` : ""}`.trim() || "Residue"
  const deg = (a: number) => `${a < 0 ? "−" : ""}${Math.abs(Math.round(a))}°`
  const colorOf = (i: number) => (judged[i].c === "outlier" ? "var(--red)" : hue)

  // ---- outliers named: above, right, left, below, whichever is free
  const placed = React.useMemo(() => {
    if (!labels || !width) return []
    const boxes: [number, number, number, number][] = []
    const out: { i: number; x: number; y: number; w: number }[] = []
    residues.forEach((r, i) => {
      if (judged[i].c !== "outlier") return
      const w = nameOf(r).length * 6.6 + 16
      const gx = sx(r.phi)
      const gy = sy(r.psi)
      const tries: [number, number][] = [
        [gx, gy - 18],
        [gx + 12 + w / 2, gy],
        [gx - 12 - w / 2, gy],
        [gx, gy + 18],
      ]
      const spot = tries.find(([x, y]) => {
        const b: [number, number, number, number] = [x - w / 2 - 2, y - 12, x + w / 2 + 2, y + 12]
        if (b[0] < ox || b[2] > ox + S || b[1] < oy || b[3] > oy + S) return false
        return !boxes.some((q) => b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1])
      })
      if (!spot) return
      boxes.push([spot[0] - w / 2 - 2, spot[1] - 12, spot[0] + w / 2 + 2, spot[1] + 12])
      out.push({ i, x: spot[0], y: spot[1], w })
    })
    return out
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [labels, residues, judged, width, S, ox])

  const mark = (k: RamaKind, x: number, y: number, r: number, fill: string, key?: React.Key) =>
    k === "gly" ? (
      <path key={key} d={`M${x},${y - r * 1.35}L${x + r * 1.2},${y + r * 0.8}L${x - r * 1.2},${y + r * 0.8}Z`} fill={fill} stroke={fill} strokeWidth={1.6} strokeLinejoin="round" />
    ) : k === "pro" ? (
      <rect key={key} x={x - r * 0.95} y={y - r * 0.95} width={r * 1.9} height={r * 1.9} rx={r * 0.5} fill={fill} />
    ) : (
      <circle key={key} cx={x} cy={y} r={r} fill={fill} />
    )

  const pct = (v: number) => `${((100 * v) / Math.max(1, residues.length)).toFixed(1)}%`
  const f = focusOf(selected ?? (focused ? cursor : null))
  const kindName = { general: "general", gly: "glycine", pro: "proline", prepro: "pre-proline" }[kind]
  const label =
    ariaLabel ??
    `Ramachandran plot of ${residues.length} residues: ${pct(counts.favoured)} favoured, ${counts.outlier} outlier${counts.outlier === 1 ? "" : "s"}${kind !== "general" ? `, ${kindName} regions` : ""}`
  const ar = active != null ? residues[active] : undefined
  const R = residues.length > 600 ? 2.2 : residues.length > 250 ? 2.8 : 3.4
  const hasGly = judged.some((j) => j.k === "gly")
  const hasPro = judged.some((j) => j.k === "pro")

  return (
    <div data-slot="ramachandran-plot" className={cn("grid w-full gap-4", className)} {...props}>
      <div
        ref={wrapRef}
        className={cn(
          "relative w-full select-none outline-none",
          selectable && "cursor-pointer rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring",
        )}
        style={{ height }}
        onPointerMove={(ev) => setHover(at(ev))}
        onPointerLeave={() => setHover(null)}
        {...(selectable
          ? {
              role: "slider",
              tabIndex: 0,
              "aria-label": label,
              "aria-valuemin": 1,
              "aria-valuemax": Math.max(1, order.length),
              "aria-valuenow": Math.max(1, order.indexOf(cursor) + 1),
              "aria-valuetext": f ? `${nameOf(f)}: phi ${Math.round(f.phi)}, psi ${Math.round(f.psi)}, ${f.class}` : label,
              onKeyDown,
              onFocus: () => setFocused(true),
              onBlur: () => setFocused(false),
              onPointerDown: (ev: React.PointerEvent) => {
                const i = at(ev)
                setSelected(i)
                if (i != null) setCursor(i)
              },
            }
          : { role: "img", "aria-label": label })}
      >
        {width > 0 && (
          <>
            <canvas ref={canvas} aria-hidden className="pointer-events-none absolute rounded-2xl" style={{ left: ox, top: oy, width: S, height: S }} />
            <svg width={width} height={height} aria-hidden className="pointer-events-none absolute inset-0 overflow-visible">
              {/* zero lines, quiet */}
              <line x1={sx(0)} x2={sx(0)} y1={oy + 6} y2={oy + S - 6} stroke="var(--background)" strokeOpacity={0.7} strokeWidth={1.5} strokeLinecap="round" />
              <line x1={ox + 6} x2={ox + S - 6} y1={sy(0)} y2={sy(0)} stroke="var(--background)" strokeOpacity={0.7} strokeWidth={1.5} strokeLinecap="round" />
              {TICKS.map((t) => (
                <g key={t}>
                  <text x={ox + S + 12} y={oy + S - ((t + 180) / 360) * S} dy="0.35em" className="fill-muted-foreground text-[0.75rem] font-[520] tabular-nums">
                    {deg(t)}
                  </text>
                  <text x={ox + ((t + 180) / 360) * S} y={oy + S + 20} textAnchor="middle" className="fill-muted-foreground text-[0.75rem] font-[520] tabular-nums">
                    {deg(t)}
                  </text>
                </g>
              ))}
              <text x={ox} y={12} className="fill-muted-foreground text-[0.75rem] font-[520]">
                ψ
              </text>
              <text x={ox + S} y={height - 2} textAnchor="end" className="fill-muted-foreground text-[0.75rem] font-[520]">
                φ
              </text>

              {/* residues: within regions in the plot's color, outliers in red and drawn last */}
              {residues.map((r, i) => (judged[i].c === "outlier" ? null : mark(judged[i].k, sx(r.phi), sy(r.psi), R, hue, i)))}
              {residues.map((r, i) => (judged[i].c === "outlier" ? mark(judged[i].k, sx(r.phi), sy(r.psi), R * 1.15, "var(--red)", i) : null))}

              {placed.map(({ i, x, y, w }) =>
                active === i ? null : (
                  <g key={i}>
                    <rect x={x - w / 2} y={y - 10} width={w} height={20} rx={10} fill="color-mix(in oklab, var(--red) 18%, var(--background))" />
                    <text x={x} y={y} dy="0.35em" textAnchor="middle" className="fill-foreground text-[0.6875rem] font-[620] tabular-nums">
                      {nameOf(residues[i])}
                    </text>
                  </g>
                ),
              )}

              {ar &&
                active != null &&
                (() => {
                  const x = sx(ar.phi)
                  const y = sy(ar.psi)
                  const text = `${nameOf(ar)}  φ ${deg(ar.phi)}  ψ ${deg(ar.psi)}`
                  const w = text.length * 6.5 + 18
                  let lx = x + 14
                  if (lx + w > width - 4) lx = x - 14 - w
                  return (
                    <g>
                      <circle cx={x} cy={y} r={R + 5} fill="none" stroke="var(--foreground)" strokeWidth={2} />
                      {mark(judged[active].k, x, y, R * 1.15, colorOf(active))}
                      <rect x={lx} y={y - 11} width={w} height={22} rx={11} fill="var(--inverse-surface)" />
                      <text x={lx + w / 2} y={y} dy="0.35em" textAnchor="middle" className="fill-inverse-foreground text-[0.75rem] font-[620] tabular-nums" xmlSpace="preserve">
                        {text}
                      </text>
                    </g>
                  )
                })()}
            </svg>
          </>
        )}
      </div>

      {legend && (
        <div className="flex flex-wrap gap-1.5" role="list" aria-label="Residues">
          {(
            [
              ["Favoured", counts.favoured, `color-mix(in oklab, ${hue} 40%, var(--surface-container))`, pct(counts.favoured)],
              ["Allowed", counts.allowed, `color-mix(in oklab, ${hue} 16%, var(--surface-container))`, pct(counts.allowed)],
              ["Outliers", counts.outlier, "var(--red)", pct(counts.outlier)],
            ] as const
          ).map(([name, n, c, p]) => (
            <span key={name} role="listitem" className="inline-flex h-7 items-center gap-1.5 rounded-full bg-surface-container px-2.5 text-[0.75rem] text-foreground">
              <span className="size-2.5 rounded-full" style={{ background: c }} />
              {name}
              <span className="tabular-nums text-muted-foreground">
                {n} ({p})
              </span>
            </span>
          ))}
          {(hasGly || hasPro) && (
            <span className="inline-flex h-7 items-center gap-3 rounded-full px-2.5 text-[0.75rem] text-muted-foreground" role="listitem">
              {hasGly && (
                <span className="inline-flex items-center gap-1.5">
                  <svg width="10" height="10" viewBox="-5 -5 10 10" aria-hidden>
                    <path d="M0,-3.8L3.4,2.4L-3.4,2.4Z" fill="currentColor" stroke="currentColor" strokeWidth={1.4} strokeLinejoin="round" />
                  </svg>
                  Glycine
                </span>
              )}
              {hasPro && (
                <span className="inline-flex items-center gap-1.5">
                  <svg width="10" height="10" viewBox="-5 -5 10 10" aria-hidden>
                    <rect x={-3.4} y={-3.4} width={6.8} height={6.8} rx={1.8} fill="currentColor" />
                  </svg>
                  Proline
                </span>
              )}
            </span>
          )}
        </div>
      )}
    </div>
  )
}

export { RamachandranPlot, type RamachandranPlotProps }
