'use strict';
const config=require('./package.json').build;
const publisher=String(process.env.EDITVISTA_PUBLISHER_NAME||'').trim();
module.exports={...config,
 forceCodeSigning:process.env.EDITVISTA_REQUIRE_SIGNING==='1',
 win:{...config.win,...(publisher?{publisherName:publisher}:{})},
 extraMetadata:{editvistaUpdatePublisher:process.env.EDITVISTA_REQUIRE_SIGNING==='1'?publisher:null}
};
