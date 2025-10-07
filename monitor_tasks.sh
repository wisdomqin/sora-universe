#!/bin/bash

# 实时监控 Sora Universe 任务状态

API_KEY="sk-ssimXYUgTg1zW21Cf1jL532KaQ9fXPPYaun9DPcuAtR7oDHF"
DB_FILE="/Users/ray/Documents/claude/sora-universe/server/data/db.json"

clear

while true; do
    echo "========================================"
    echo "  Sora Universe 任务监控"
    echo "  时间: $(date '+%H:%M:%S')"
    echo "========================================"
    echo ""

    # 提取 processing 状态的任务
    processing_tasks=$(cat "$DB_FILE" | python3 -c "
import sys, json
data = json.load(sys.stdin)
tasks = [obj for obj in data['gameObjects'] if obj.get('status') == 'processing']
for task in tasks:
    print(f\"{task['_id']}|{task['name']}|{task.get('videoId', 'N/A')}\")
")

    if [ -z "$processing_tasks" ]; then
        echo "✅ 没有正在处理的任务"
    else
        echo "🔄 正在处理的任务:"
        echo ""

        while IFS='|' read -r task_id name video_id; do
            echo "📝 $name"
            echo "   Object ID: $task_id"

            if [ "$video_id" != "N/A" ]; then
                # 查询 Sora API 状态
                response=$(curl -s -X GET "https://api.whatai.cc/v2/videos/generations/$video_id" \
                    -H "Authorization: Bearer $API_KEY" 2>/dev/null)

                if [ -n "$response" ]; then
                    status=$(echo "$response" | python3 -c "import sys, json; data=json.load(sys.stdin); print(data.get('status', 'UNKNOWN'))" 2>/dev/null)
                    progress=$(echo "$response" | python3 -c "import sys, json; data=json.load(sys.stdin); print(data.get('progress', '0%'))" 2>/dev/null)
                    fail_reason=$(echo "$response" | python3 -c "import sys, json; data=json.load(sys.stdin); print(data.get('fail_reason', ''))" 2>/dev/null)

                    if [ "$status" == "SUCCESS" ]; then
                        echo "   ✅ 状态: $status | 进度: $progress"
                    elif [ "$status" == "FAILED" ] || [ "$status" == "FAILURE" ]; then
                        echo "   ❌ 状态: $status | 原因: $fail_reason"
                    elif [ "$status" == "IN_PROGRESS" ]; then
                        echo "   ⏳ 状态: $status | 进度: $progress"
                    else
                        echo "   ⏸️  状态: $status | 进度: $progress"
                    fi
                else
                    echo "   ⚠️  无法查询状态"
                fi
            else
                echo "   ⏸️  等待提交到 API..."
            fi
            echo ""
        done <<< "$processing_tasks"
    fi

    # 统计信息
    echo "========================================"
    echo "📊 统计信息:"

    completed_count=$(cat "$DB_FILE" | python3 -c "import sys, json; data=json.load(sys.stdin); print(len([o for o in data['gameObjects'] if o.get('status') == 'completed']))")
    failed_count=$(cat "$DB_FILE" | python3 -c "import sys, json; data=json.load(sys.stdin); print(len([o for o in data['gameObjects'] if o.get('status') == 'failed']))")
    processing_count=$(cat "$DB_FILE" | python3 -c "import sys, json; data=json.load(sys.stdin); print(len([o for o in data['gameObjects'] if o.get('status') == 'processing']))")
    pending_count=$(cat "$DB_FILE" | python3 -c "import sys, json; data=json.load(sys.stdin); print(len([o for o in data['gameObjects'] if o.get('status') == 'pending']))")

    echo "   ✅ 已完成: $completed_count"
    echo "   ❌ 失败: $failed_count"
    echo "   🔄 处理中: $processing_count"
    echo "   ⏸️  等待中: $pending_count"

    # Bull 队列状态
    queue_wait=$(redis-cli LLEN bull:video-generation:wait 2>/dev/null || echo "N/A")
    queue_active=$(redis-cli LLEN bull:video-generation:active 2>/dev/null || echo "N/A")

    echo ""
    echo "   📦 Bull 队列 - 等待: $queue_wait | 活跃: $queue_active"
    echo "========================================"
    echo ""
    echo "按 Ctrl+C 退出，刷新间隔: 10秒"

    sleep 10
    clear
done
