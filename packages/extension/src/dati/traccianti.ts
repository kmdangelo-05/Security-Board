/**
 * Domini usati solo per pubblicità e analisi (elenco compilato a mano): i loro cookie si possono cancellare.
 * Niente domini dove si accede con un account (facebook.com, linkedin.com…): per quelli solo i sottodomini di tracciamento.
 */
export const TRACCIANTI = [
  'doubleclick.net', 'googlesyndication.com', 'googleadservices.com', 'google-analytics.com', 'googletagmanager.com',
  'googletagservices.com', 'facebook.net', 'ads-twitter.com', 'analytics.twitter.com',
  'ads.linkedin.com', 'bat.bing.com', 'clarity.ms', 'analytics.tiktok.com', 'tr.snapchat.com', 'ct.pinterest.com', 'sslwidget.criteo.com', 'bidder.criteo.com',
  'criteo.net', 'trc.taboola.com', 'cdn.taboola.com', 'widgets.outbrain.com', 'amplify.outbrain.com', 'adnxs.com', 'rubiconproject.com', 'pubmatic.com', 'openx.net',
  'casalemedia.com', 'adsrvr.org', 'amazon-adsystem.com', 'scorecardresearch.com', 'quantserve.com', 'static.hotjar.com', 'script.hotjar.com',
  'mouseflow.com', 'rs.fullstory.com', 'edge.fullstory.com', 'api-js.mixpanel.com', 'cdn.mxpnl.com', 'segment.io', 'api2.amplitude.com', 'cdn.amplitude.com', 'js-agent.newrelic.com', 'nr-data.net',
  'adform.net', 'smartadserver.com', 'teads.tv', 'bidswitch.net', 'mathtag.com', 'rlcdn.com', 'bluekai.com',
  'demdex.net', 'krxd.net', 'exelator.com', 'agkn.com', 'mc.yandex.ru', 'sharethrough.com',
  'indexww.com', '3lift.com', 'yieldmo.com', 'moatads.com', 'adroll.com', 'matomo.cloud', 'hs-analytics.net',
];

/** Cookie di tracciamento impostati sul dominio del sito visitato. */
export const NOMI_TRACCIANTI = /^(_ga($|_)|_gid$|_gcl|_fbp$|_hj|_uet|_ttp$)/;
