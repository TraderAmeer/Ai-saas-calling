import React, { useState } from 'react';
import { Wrench, Plus, Trash2, Globe, Code, ShieldCheck, AlertCircle } from 'lucide-react';
import Card, { CardHeader, CardContent } from '../../../../components/ui/Card';
import Input from '../../../../components/ui/Input';
import Select from '../../../../components/ui/Select';
import Button from '../../../../components/ui/Button';
import Badge from '../../../../components/ui/Badge';

export const ToolsTab = ({ values, onChange, disabled }) => {
  const tools = values.tools || [];
  const [showAddForm, setShowAddForm] = useState(false);
  const [toolName, setToolName] = useState('');
  const [toolDesc, setToolDesc] = useState('');
  const [endpointUrl, setEndpointUrl] = useState('');
  const [method, setMethod] = useState('POST');
  const [paramSchemaText, setParamSchemaText] = useState('{\n  "type": "object",\n  "properties": {}\n}');
  const [formError, setFormError] = useState(null);

  const handleToggleTool = (toolId, enabled) => {
    const updated = tools.map((t) => (t.toolId === toolId ? { ...t, enabled } : t));
    onChange({ ...values, tools: updated });
  };

  const handleDeleteTool = (toolId) => {
    const updated = tools.filter((t) => t.toolId !== toolId);
    onChange({ ...values, tools: updated });
  };

  const handleAddTool = () => {
    setFormError(null);
    if (!toolName.trim()) {
      setFormError('Function name is required');
      return;
    }
    if (!/^[a-zA-Z0-9_-]{1,64}$/.test(toolName.trim())) {
      setFormError('Tool name must be alphanumeric with underscores/dashes (no spaces)');
      return;
    }
    if (!toolDesc.trim()) {
      setFormError('Function description is required');
      return;
    }

    let parsedSchema = {};
    try {
      if (paramSchemaText.trim()) {
        parsedSchema = JSON.parse(paramSchemaText);
      }
    } catch {
      setFormError('Parameters schema must be valid JSON');
      return;
    }

    const newTool = {
      toolId: `tool-${Date.now()}`,
      name: toolName.trim(),
      description: toolDesc.trim(),
      endpointUrl: endpointUrl.trim(),
      method,
      parametersSchema: parsedSchema,
      enabled: true,
    };

    onChange({
      ...values,
      tools: [...tools, newTool],
    });

    // Reset form
    setToolName('');
    setToolDesc('');
    setEndpointUrl('');
    setMethod('POST');
    setParamSchemaText('{\n  "type": "object",\n  "properties": {}\n}');
    setShowAddForm(false);
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <Card>
        <CardHeader
          title="AI Tools & Function Calling Schemas"
          description="Define declarative function schemas (e.g. check calendar, lookup order, book appointment) that the AI agent can autonomously trigger."
          action={
            !disabled &&
            !showAddForm && (
              <Button
                size="sm"
                onClick={() => setShowAddForm(true)}
                leftIcon={Plus}
              >
                Add Function Tool
              </Button>
            )
          }
        />
        <CardContent className="space-y-4">
          {/* Add Tool Form */}
          {showAddForm && (
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-4 animate-in fade-in">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                  <Wrench className="w-4 h-4 text-indigo-600" />
                  Define New Function Tool
                </h4>
                <button
                  type="button"
                  onClick={() => setShowAddForm(false)}
                  className="text-xs text-slate-400 hover:text-slate-700"
                >
                  Cancel
                </button>
              </div>

              {formError && (
                <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Input
                  label="Function Name (Identifier)"
                  placeholder="e.g. check_appointment_slot"
                  value={toolName}
                  onChange={(e) => setToolName(e.target.value)}
                  helperText="Alphanumeric with underscores (no spaces)"
                />

                <Select
                  label="HTTP Method"
                  options={[
                    { value: 'POST', label: 'POST' },
                    { value: 'GET', label: 'GET' },
                    { value: 'PUT', label: 'PUT' },
                  ]}
                  value={method}
                  onChange={(e) => setMethod(e.target.value)}
                />
              </div>

              <Input
                label="Webhook Endpoint URL"
                placeholder="https://api.yourcompany.com/webhooks/check-slot"
                value={endpointUrl}
                onChange={(e) => setEndpointUrl(e.target.value)}
                helperText="Must be a public HTTPS endpoint (SSRF protection active)"
              />

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                  Tool Description (LLM Instruction)
                </label>
                <textarea
                  rows={2}
                  value={toolDesc}
                  onChange={(e) => setToolDesc(e.target.value)}
                  placeholder="Explains to the AI agent when and why to invoke this tool..."
                  className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 bg-white placeholder-slate-400 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                  Parameters JSON Schema
                </label>
                <textarea
                  rows={4}
                  value={paramSchemaText}
                  onChange={(e) => setParamSchemaText(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs font-mono rounded-lg border border-slate-200 bg-white placeholder-slate-400 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => setShowAddForm(false)}
                >
                  Cancel
                </Button>
                <Button size="sm" onClick={handleAddTool}>
                  Save Tool Definition
                </Button>
              </div>
            </div>
          )}

          {/* Tools List */}
          <div className="space-y-3">
            {tools.map((tool) => (
              <div
                key={tool.toolId}
                className="p-4 rounded-xl bg-white border border-slate-200 shadow-sm flex items-start justify-between gap-4"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-slate-900">
                      {tool.name}
                    </span>
                    <Badge variant={tool.enabled ? 'primary' : 'neutral'} size="sm">
                      {tool.method}
                    </Badge>
                  </div>

                  <p className="text-xs text-slate-600 line-clamp-2">
                    {tool.description}
                  </p>

                  {tool.endpointUrl && (
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-400 font-mono pt-1">
                      <Globe className="w-3 h-3 text-slate-400 flex-shrink-0" />
                      <span className="truncate">{tool.endpointUrl}</span>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-3 flex-shrink-0">
                  <label className="flex items-center gap-1.5 cursor-pointer text-xs text-slate-600">
                    <input
                      type="checkbox"
                      checked={tool.enabled}
                      onChange={(e) => handleToggleTool(tool.toolId, e.target.checked)}
                      disabled={disabled}
                      className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    <span>Active</span>
                  </label>

                  {!disabled && (
                    <button
                      type="button"
                      onClick={() => handleDeleteTool(tool.toolId)}
                      className="p-1 text-slate-400 hover:text-rose-600 transition-colors"
                      title="Delete Tool"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}

            {tools.length === 0 && !showAddForm && (
              <div className="p-8 text-center bg-slate-50 rounded-xl border border-dashed border-slate-200">
                <Wrench className="w-8 h-8 mx-auto text-slate-400 mb-2" />
                <p className="text-xs font-semibold text-slate-700">No function tools configured</p>
                <p className="text-xs text-slate-400 mt-1">
                  Add tools to empower the agent to perform external API requests during conversations.
                </p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default ToolsTab;
