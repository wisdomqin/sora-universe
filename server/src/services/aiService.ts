import fs from 'fs';
import path from 'path';
import yaml from 'js-yaml';

interface Config {
  deepseek: {
    apiKey: string;
    baseURL: string;
    model: string;
  };
}

// 加载配置
const configPath = path.join(process.cwd(), '..', 'config.yaml');
const config = yaml.load(fs.readFileSync(configPath, 'utf8')) as Config;

/**
 * 调用 DeepSeek API
 */
async function callDeepSeek(messages: Array<{ role: string; content: string }>): Promise<string> {
  const response = await fetch(`${config.deepseek.baseURL}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${config.deepseek.apiKey}`,
    },
    body: JSON.stringify({
      model: config.deepseek.model,
      messages,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`DeepSeek API error: ${response.status} - ${errorText}`);
  }

  const data = await response.json();
  return data.choices[0].message.content;
}

/**
 * 判断对象是否是动物
 */
export async function isAnimal(objectName: string): Promise<boolean> {
  try {
    const result = await callDeepSeek([
      {
        role: 'system',
        content: `你是一个分类专家。请判断用户输入的对象名称是否是动物。
- 真实存在的动物（猫、狗、老虎等）→ 是
- 虚构的动物或生物（龙、凤凰、精灵、怪兽等）→ 是
- 拟人化的动物或卡通形象（皮卡丘、米老鼠等）→ 是
- 一些带梗的形象（宇宙的旁观者、谐音梗魔王、键盘侠）→ 是
- 无生命的物体（桌子、石头、房子等）→ 否

只回答"是"或"否"，不要有任何其他内容。`,
      },
      {
        role: 'user',
        content: `这个对象是动物吗："${objectName}"`,
      },
    ]);

    return result.trim().includes('是');
  } catch (error) {
    console.error('❌ AI classification error:', error);
    // 默认返回 false（非动物）
    return false;
  }
}

/**
 * 判断两个动物的 PK 结果
 */
export async function decideBattle(
  animal1Name: string,
  animal2Name: string
): Promise<{ winnerId: 1 | 2; reason: string }> {
  try {
    const result = await callDeepSeek([
      {
        role: 'system',
        content: `你是一个充满创意的战斗裁判。两个生物/对象即将进行PK战斗。
请根据你的想象力和创意，判断谁会获胜。
判断标准可以非常脑洞大开，不需要遵循常规逻辑，让用户猜不到规律。
例如：可以根据名字的字数、听起来的气势、想象中的能力、甚至完全随机的理由等等。

请按以下格式回复（不要有任何其他内容）：
获胜者: 1 或 2
原因: [50字以内的获胜原因，要有趣且出人意料]`,
      },
      {
        role: 'user',
        content: `1号: ${animal1Name}\n2号: ${animal2Name}\n\n请判断谁会获胜？`,
      },
    ]);

    console.log('🤖 AI Battle Result:', result);

    // 解析结果
    const winnerMatch = result.match(/获胜者[:：]\s*([12])/);
    const reasonMatch = result.match(/原因[:：]\s*(.+)/);

    if (!winnerMatch) {
      throw new Error('无法解析获胜者');
    }

    const winnerId = parseInt(winnerMatch[1]) as 1 | 2;
    const reason = reasonMatch ? reasonMatch[1].trim().substring(0, 50) : '实力更强';

    return { winnerId, reason };
  } catch (error) {
    console.error('❌ AI battle decision error:', error);
    // 随机决定胜者
    const winnerId = Math.random() < 0.5 ? 1 : 2;
    return { winnerId: winnerId as 1 | 2, reason: '势均力敌，但运气稍胜一筹' };
  }
}
