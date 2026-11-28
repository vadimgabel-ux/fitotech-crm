#!/bin/sh
# Polls i@fitotech.lu and reacts to campaign replies/bounces. Runs 24/7 (replies arrive
# any time). Mirrors cron-run-due.sh. Install: */15 * * * * /opt/fitotech-crm/cron-process-inbox.sh >> /var/log/outreach-inbox.log 2>&1
docker exec fitotech-crm-crm-1 node -e "fetch('http://localhost:3000/api/external/outreach/process-inbox',{method:'POST',headers:{Authorization:'Bearer '+process.env.CRM_API_TOKEN}}).then(r=>r.text()).then(t=>console.log(new Date().toISOString(),t)).catch(e=>console.log(new Date().toISOString(),'ERR',e.message))"
